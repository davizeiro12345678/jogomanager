// Baked cylindrical cloud field. Six fixed, periodic noise bands describe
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
  const warp = (noise(u, v, 12, 5, seed + 31) - 0.5) * 0.16;
  const mass =
    0.56 * noise(u, v + warp, 14, 7, seed) +
    0.255 * noise(u, v + warp, 33, 16, seed + 1) +
    0.11 * noise(u, v, 69, 32, seed + 2) +
    0.055 * noise(u, v, 161, 76, seed + 3) +
    0.02 * noise(u, v, 317, 156, seed + 4);
  const altitude = smooth(0.07, 0.27, v) * (1 - smooth(0.77, 0.99, v));
  const bank = smooth(overcast ? 0.27 : 0.45, overcast ? 0.65 : 0.73, mass) * altitude;
  const cirrus = smooth(0.55, 0.83, noise(u + v * 0.045, v, 12, 41, seed + 5));
  return clamp(bank + cirrus * 0.25 * smooth(0.03, 0.18, v) * (1 - smooth(0.34, 0.62, v)));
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
  const opacity = overcast ? 4.6 : 3.25;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const d = field[i]!;
      // Fractional interpolation keeps illumination continuous at the meridian.
      const fraction = sunFraction[x]!;
      const sunRow = Math.max(0, y - 3) * width;
      const towardSun =
        field[sunRow + sunLeft[x]!]! * (1 - fraction) + field[sunRow + sunRight[x]!]! * fraction;
      const silver = clamp(0.48 + 2.7 * (d - towardSun) + 0.18 * sunCosine[x]!);
      const luminance = clamp(0.28 + silver * 0.61 - 0.27 * d);
      for (let k = 0; k < 3; k++)
        rgba[i * 4 + k] = shadow[k]! + (light[k]! - shadow[k]!) * luminance;
      rgba[i * 4 + 3] = (1 - Math.exp(-d * opacity)) * 250;
    }
  }
  return rgba;
}
