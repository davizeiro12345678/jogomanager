// Baked cylindrical cloud field. Fixed, periodic noise bands describe
// the same silhouette, density and lighting, instead of overlaying circles.
const clamp = (v: number) => Math.max(0, Math.min(1, v));
function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function lattice(x: number, y: number, period: number, seed: number) {
  if (x < 0 || x >= period) x = ((x % period) + period) % period;
  let h = Math.imul(x + seed, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae3d);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(u: number, v: number, nx: number, ny: number, seed: number) {
  const x = u * nx;
  const y = v * ny;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const a = smooth(0, 1, x - i);
  const b = smooth(0, 1, y - j);
  const top = lattice(i, j, nx, seed) * (1 - a) + lattice(i + 1, j, nx, seed) * a;
  const bottom = lattice(i, j + 1, nx, seed) * (1 - a) + lattice(i + 1, j + 1, nx, seed) * a;
  return top * (1 - b) + bottom * b;
}

export function cloudDensity(u: number, v: number, overcast: boolean) {
  const seed = overcast ? 713 : 318;
  const shear = v * (overcast ? 0.035 : 0.068);
  const warp = (noise(u + shear, v, 10, 5, seed + 31) - 0.5) * 0.17;
  // Clear skies break into individual cumulus towers. Storm cover uses
  // longer bands, and fine wind-sheared ridges carve gaps into their edges.
  const horizontal = overcast ? 8 : 14;
  const vertical = overcast ? 10 : 6;
  const mass =
    0.54 * noise(u + shear, v + warp, horizontal, vertical, seed) +
    0.25 * noise(u + shear, v + warp, horizontal * 3, vertical * 3, seed + 1) +
    0.125 * noise(u + shear, v, 67, 35, seed + 2) +
    0.06 * noise(u + shear, v, 153, 81, seed + 3) +
    0.025 * noise(u + shear, v, 307, 156, seed + 4);
  const altitude = smooth(0.07, 0.3, v) * (1 - smooth(0.72, 0.99, v));
  const bank = smooth(overcast ? 0.24 : 0.44, overcast ? 0.68 : 0.74, mass) * altitude;
  const wisps = smooth(0.55, 0.84, noise(u - v * 0.12, v, 9, 55, seed + 5));
  const envelope = smooth(0.03, 0.18, v) * (1 - smooth(0.32, 0.58, v));
  return clamp(bank + wisps * (overcast ? 0.11 : 0.23) * envelope);
}

type RGB = readonly [number, number, number];
/** sRGB canvas overlay, with shadowing and silver edges recovered from neighbouring density. */
export function shadeClouds(
  width: number,
  height: number,
  overcast: boolean,
  bearing: number,
  light: RGB,
  shadow: RGB,
) {
  const field = new Float32Array(width * height);
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    // Outside both vertical envelopes density is exactly zero, including at
    // the horizon seam. Leave those rows zero-initialized.
    if (v <= 0.03 || v >= 0.99) continue;
    for (let x = 0; x < width; x++) field[y * width + x] = cloudDensity(x / width, v, overcast);
  }
  // Sun alignment depends only on longitude. Reuse the same weighted samples
  // for every row instead of evaluating trigonometry per pixel.
  const sunLeft = new Int32Array(width);
  const sunRight = new Int32Array(width);
  const sunFraction = new Float64Array(width);
  const sunCosine = new Float64Array(width);
  for (let x = 0; x < width; x++) {
    const angle = 2 * Math.PI * (bearing - x / width);
    const sampleX = x + 2 * Math.sin(angle);
    const x0 = Math.floor(sampleX);
    sunLeft[x] = (x0 + width) % width;
    sunRight[x] = (x0 + width + 1) % width;
    sunFraction[x] = sampleX - x0;
    sunCosine[x] = Math.cos(angle);
  }
  const opacity = overcast ? 5.1 : 3.7;
  const sunRise = Math.max(1, Math.round(height * 0.047));
  for (let y = 1; y < height - 1; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const d = field[i]!;
      // Fractional interpolation keeps illumination continuous at the meridian.
      const fraction = sunFraction[x]!;
      const sunRow = Math.max(0, y - sunRise) * width;
      const towardSun =
        field[sunRow + sunLeft[x]!]! * (1 - fraction) + field[sunRow + sunRight[x]!]! * fraction;
      const silver = clamp(0.5 + 3.6 * (d - towardSun) + 0.15 * sunCosine[x]!);
      const depth = smooth(0.04, 0.75, d);
      // Thin sun-facing edges scatter light, while the thick rain-bearing
      // underside stays dark even when the rim catches the key light.
      const underside = smooth(0.37, 0.87, y / height) * depth;
      const luminance = clamp(
        0.33 + silver * 0.67 - depth * 0.21 - underside * (overcast ? 0.37 : 0.21),
      );
      for (let k = 0; k < 3; k++)
        rgba[i * 4 + k] = shadow[k]! + (light[k]! - shadow[k]!) * luminance;
      rgba[i * 4 + 3] = (1 - Math.exp(-d * opacity)) * 250;
    }
  }
  return rgba;
}
