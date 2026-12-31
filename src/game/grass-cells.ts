/** Six view planes as nx, ny, nz, distance (the layout of a THREE.Frustum). */
export type ViewPlanes = Float32Array;

export type SwardSelection = { count: number; reach: number };

/**
 * Chooses the field cells in view, nearest first, and writes one instance
 * matrix per cell. Cells are visited in square rings around the lens, so the
 * order needs no sorting and no allocation. A ring that would exceed the
 * capacity is dropped whole: `reach` is then the distance at which leaves must
 * already have faded, and nothing pops at the edge of the budget.
 */
export function selectSwardCells(
  eye: Readonly<{ x: number; y: number; z: number }>,
  planes: ViewPlanes,
  size: number,
  halfX: number,
  halfZ: number,
  range: number,
  capacity: number,
  matrices: Float32Array,
  out: SwardSelection,
): SwardSelection {
  out.count = 0;
  out.reach = 0;
  if (![eye.x, eye.y, eye.z, range].every(Number.isFinite) || range <= eye.y) return out;
  const columns = Math.ceil((halfX * 2) / size);
  const rows = Math.ceil((halfZ * 2) / size);
  const column = Math.floor((eye.x + halfX) / size);
  const row = Math.floor((eye.z + halfZ) / size);
  const radius = size * 0.75;
  const flat = Math.sqrt(range * range - eye.y * eye.y);
  const rings = Math.ceil(flat / size) + 1;
  let count = 0;
  let reach = range;
  for (let ring = 0; ring <= rings; ring += 1) {
    const start = count;
    let full = false;
    for (let dz = -ring; dz <= ring && !full; dz += 1) {
      const r = row + dz;
      if (r < 0 || r >= rows) continue;
      const step = dz === -ring || dz === ring ? 1 : ring * 2;
      for (let dx = -ring; dx <= ring; dx += step || 1) {
        const c = column + dx;
        if (c < 0 || c >= columns) continue;
        const x = (c + 0.5) * size - halfX;
        const z = (r + 0.5) * size - halfZ;
        if (Math.hypot(x - eye.x, z - eye.z) > flat + radius) continue;
        let inside = true;
        for (let p = 0; p < 24; p += 4)
          if (planes[p]! * x + planes[p + 2]! * z + planes[p + 3]! < -radius) {
            inside = false;
            break;
          }
        if (!inside) continue;
        if (count === capacity) {
          full = true;
          break;
        }
        writeCell(matrices, count, c, r, x, z);
        count += 1;
      }
    }
    if (full) {
      count = start;
      // The nearest point of a dropped ring is a whole ring minus the lens offset.
      reach = Math.min(range, Math.hypot(Math.max(0, ring - 1) * size, eye.y));
      break;
    }
  }
  out.count = count;
  out.reach = reach;
  return out;
}

/** Quarter turns picked from the cell's address hide the repeated planting. */
function writeCell(m: Float32Array, i: number, c: number, r: number, x: number, z: number) {
  let hash = Math.imul(c + 11, 0x9e3779b1) ^ Math.imul(r + 5, 0x85ebca77);
  hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d);
  const turn = (hash >>> 17) & 3;
  const cos = turn === 0 ? 1 : turn === 2 ? -1 : 0;
  const sin = turn === 1 ? 1 : turn === 3 ? -1 : 0;
  const o = i * 16;
  m[o] = cos;
  m[o + 1] = 0;
  m[o + 2] = -sin;
  m[o + 3] = 0;
  m[o + 4] = 0;
  m[o + 5] = 1;
  m[o + 6] = 0;
  m[o + 7] = 0;
  m[o + 8] = sin;
  m[o + 9] = 0;
  m[o + 10] = cos;
  m[o + 11] = 0;
  m[o + 12] = x;
  m[o + 13] = 0;
  m[o + 14] = z;
  m[o + 15] = 1;
}
