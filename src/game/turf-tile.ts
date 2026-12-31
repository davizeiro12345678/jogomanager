/** Metres covered by one repeat of the tile. */
export const TURF_TILE_METRES = 1.5;

/**
 * Sward seen from above, drawn blade by blade into a depth buffer.
 *
 * RGBA8, linear: R = leaf tone, G = leaf height, BA = surface tilt along x/z.
 * Tone and tilt average exactly mid-grey over any 32 px block, so mipmaps fade
 * the detail to a neutral value: distant grass can neither shimmer nor show a
 * repeating grid. No randomness beyond the seed.
 */
export function buildTurfTile(size = 512, seed = 0x7a31f): Uint8Array {
  if (!Number.isInteger(size) || size < 64 || size > 1024 || size & (size - 1))
    throw new RangeError("Turf tile size must be a power of two from 64 to 1024");
  let state = seed | 0 || 1;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  const mask = size - 1;
  const pixels = size * size;
  const height = new Float32Array(pixels);
  const tone = new Float32Array(pixels).fill(0.2);
  const tiltX = new Float32Array(pixels);
  const tiltZ = new Float32Array(pixels);
  const scale = size / 512;
  const blades = Math.round(17_000 * scale * scale);
  for (let blade = 0; blade < blades; blade += 1) {
    let x = random() * size;
    let y = random() * size;
    // The mower combs the sward along v; a third of the leaves still stray.
    const spread = random() < 0.34 ? 3.1 : 0.95;
    let angle = Math.PI / 2 + (random() + random() - 1) * spread;
    const curl = (random() - 0.5) * 0.09;
    const steps = Math.round((9 + random() * 11) * scale);
    const base = random() * 0.45;
    const rise = 0.32 + random() * 0.3;
    const shade = 0.7 + random() * 0.6;
    const half = (0.75 + random() * 0.6) * Math.max(1, scale);
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const z = base + rise * t * (1.55 - 0.55 * t);
      const width = half * (1 - t * t * 0.8);
      const reach = Math.ceil(width);
      const lit = shade * (0.4 + 0.72 * t);
      for (let side = -reach; side <= reach; side += 1) {
        const across = side / (width + 0.35);
        if (across > 1 || across < -1) continue;
        const index =
          ((Math.floor(y + cos * side) & mask) * size + (Math.floor(x - sin * side) & mask)) | 0;
        const top = z - across * across * 0.05;
        if (top <= height[index]!) continue;
        height[index] = top;
        // Folded leaf: a pale midrib and two faces turned away from each other.
        tone[index] = lit * (1.08 - 0.26 * Math.abs(across));
        tiltX[index] = -sin * across * 0.62 - cos * rise * (0.75 - t * 0.7);
        tiltZ[index] = cos * across * 0.62 - sin * rise * (0.75 - t * 0.7);
      }
      x += cos;
      y += sin;
      angle += curl;
    }
  }
  const out = new Uint8Array(pixels * 4);
  const channels = [
    [tone, 0, 118],
    [tiltX, 2, 104],
    [tiltZ, 3, 104],
  ] as const;
  for (const [values, channel, gain] of channels) {
    const low = blockMeans(values, size);
    for (let y = 0; y < size; y += 1)
      for (let x = 0; x < size; x += 1) {
        const i = y * size + x;
        const value = 127.5 + (values[i]! - sampleBlocks(low, size, x, y)) * gain;
        out[i * 4 + channel] = value < 0 ? 0 : value > 255 ? 255 : value + 0.5;
      }
  }
  for (let i = 0; i < pixels; i += 1) out[i * 4 + 1] = Math.min(255, height[i]! * 235);
  return out;
}

const BLOCK = 32;

function blockMeans(values: Float32Array, size: number) {
  const cells = size / BLOCK;
  const means = new Float32Array(cells * cells);
  for (let y = 0; y < size; y += 1) {
    const row = Math.floor(y / BLOCK) * cells;
    for (let x = 0; x < size; x += 1) means[row + Math.floor(x / BLOCK)]! += values[y * size + x]!;
  }
  for (let i = 0; i < means.length; i += 1) means[i]! /= BLOCK * BLOCK;
  return means;
}

/** Periodic bilinear lookup, so the correction adds no block edges. */
function sampleBlocks(means: Float32Array, size: number, x: number, y: number) {
  const cells = size / BLOCK;
  const gx = (x + 0.5) / BLOCK - 0.5;
  const gy = (y + 0.5) / BLOCK - 0.5;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const tx = gx - ix;
  const ty = gy - iy;
  const wrap = cells - 1;
  const top = (iy & wrap) * cells;
  const bottom = ((iy + 1) & wrap) * cells;
  const left = ix & wrap;
  const right = (ix + 1) & wrap;
  return (
    (means[top + left]! * (1 - tx) + means[top + right]! * tx) * (1 - ty) +
    (means[bottom + left]! * (1 - tx) + means[bottom + right]! * tx) * ty
  );
}
