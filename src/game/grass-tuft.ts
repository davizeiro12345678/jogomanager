import * as THREE from "three";

/** One instance is a square of planted sward, repeated over the visible field. */
export type SwardCell = Readonly<{
  /** Side of the square, in metres. */
  size: number;
  blades: number;
  /** Quads below the triangular tip: 2 bends smoothly, 1 is enough far away. */
  segments: number;
  /** Multiplies the blade width; sparse distant leaves stand for several. */
  width: number;
  far: boolean;
}>;

/** Life-size leaves at the lens. 2.0 m cells follow the edges of the view closely. */
export const NEAR_SWARD: SwardCell = {
  size: 2,
  blades: 1_900,
  segments: 2,
  width: 1,
  far: false,
};
/** Sparser, wider leaves that carry the sward on until it is a pixel tall. */
export const FAR_SWARD: SwardCell = {
  size: 4,
  blades: 1_300,
  segments: 1,
  width: 1.7,
  far: true,
};

const LEAVES_PER_TUFT = 7;

/**
 * Clumps of curved leaves. `position` holds the finished shape in cell space;
 * the shader also needs, per vertex:
 *  - `blade` = root x, root z, stable random number, signed half width;
 *  - `uv`    = 1 on the far cell (else 0), height along the leaf (0 root, 1 tip);
 *  - `normal` = the leaf's own face; its width runs along (normal.z, -normal.x).
 * Leaves are stored in random order, so any prefix is a uniform thinning.
 */
export function createSwardCell(cell: SwardCell, seed = 0x51f15e): THREE.BufferGeometry {
  let state = seed | 0 || 1;
  const random = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
  const { size, blades, segments, far } = cell;
  const perBlade = segments * 2 + 3;
  const vertices = blades * perBlade;
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const blade = new Float32Array(vertices * 4);
  const uv = new Float32Array(vertices * 2);
  const index = new Uint16Array(blades * (segments * 2 + 1) * 3);

  const tufts = Math.ceil(blades / LEAVES_PER_TUFT);
  const side = Math.ceil(Math.sqrt(tufts));
  const order = Array.from({ length: tufts }, (_, i) => (i + 0.5) / tufts);
  // Jittered grid in shuffled order: even cover without rows, at any count.
  for (let i = tufts - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const tuftX = new Float32Array(tufts);
  const tuftZ = new Float32Array(tufts);
  for (let i = 0; i < tufts; i += 1) {
    const slot = Math.floor(order[i]! * side * side);
    tuftX[i] = (((slot % side) + random()) / side - 0.5) * size;
    tuftZ[i] = ((Math.floor(slot / side) + random()) / side - 0.5) * size;
  }

  let v = 0;
  let f = 0;
  for (let i = 0; i < blades; i += 1) {
    const tuft = i % tufts;
    const around = random() * Math.PI * 2;
    const spread = Math.sqrt(random()) * (far ? 0.09 : 0.055);
    const wrap = (value: number) => value - Math.round(value / size) * size;
    const x = wrap(tuftX[tuft]! + Math.cos(around) * spread);
    const z = wrap(tuftZ[tuft]! + Math.sin(around) * spread);
    // Outer leaves fall outwards; three habits: upright, arched and folded over.
    const habit = random();
    const height = (habit < 0.2 ? 0.024 : 0.031) + random() * 0.011;
    const fall = (habit < 0.2 ? 0.024 : habit < 0.6 ? 0.007 : 0.014) + random() * 0.007;
    const heading = around + (random() - 0.5) * 1.5;
    const dirX = Math.cos(heading);
    const dirZ = Math.sin(heading);
    const twist = heading + Math.PI / 2 + (random() - 0.5) * 1.2;
    const wideX = Math.cos(twist);
    const wideZ = Math.sin(twist);
    const half = (0.0024 + random() * 0.0014) * cell.width;
    const tone = random();
    const first = v;
    for (let ring = 0; ring <= segments + 1; ring += 1) {
      const t = ring / (segments + 1);
      const y = height * t * (1.18 - 0.18 * t);
      const out = fall * t * t;
      const widthAt = half * (t < 1 ? 1 - t * t * 0.55 : 0);
      // Face normal of the curved ribbon: width × slope.
      const slopeOut = 2 * fall * t;
      const slopeUp = height * (1.18 - 0.36 * t);
      let nx = -slopeUp * wideZ;
      let ny = slopeOut * (dirX * wideZ - dirZ * wideX);
      let nz = slopeUp * wideX;
      const length = Math.hypot(nx, ny, nz);
      nx /= length;
      ny /= length;
      nz /= length;
      for (let s = ring > segments ? 0 : -1; s <= 1; s += 2) {
        position[v * 3] = x + dirX * out + wideX * widthAt * s;
        position[v * 3 + 1] = y;
        position[v * 3 + 2] = z + dirZ * out + wideZ * widthAt * s;
        normal[v * 3] = nx;
        normal[v * 3 + 1] = ny;
        normal[v * 3 + 2] = nz;
        blade[v * 4] = x;
        blade[v * 4 + 1] = z;
        blade[v * 4 + 2] = tone;
        blade[v * 4 + 3] = widthAt * s;
        uv[v * 2] = far ? 1 : 0;
        uv[v * 2 + 1] = t;
        v += 1;
        if (ring > segments) break;
      }
      if (ring < segments) {
        const a = first + ring * 2;
        index[f++] = a;
        index[f++] = a + 2;
        index[f++] = a + 1;
        index[f++] = a + 1;
        index[f++] = a + 2;
        index[f++] = a + 3;
      } else if (ring === segments) {
        const a = first + ring * 2;
        index[f++] = a;
        index[f++] = a + 2;
        index[f++] = a + 1;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("blade", new THREE.BufferAttribute(blade, 4));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

/** Triangles of one leaf, used to thin a cell through its draw range. */
export const swardBladeIndices = (cell: SwardCell) => (cell.segments * 2 + 1) * 3;
