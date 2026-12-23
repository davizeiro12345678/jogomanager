import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stadiumChairGeometry } from "./stadium-seat-geometry";

/** Height of the supporter's origin (the lower ribs) above the tread. */
export const SUPPORTER_ORIGIN = 0.84;
/** `crowdRegion` of the chair. Lower ids are the parts of a person. */
export const CHAIR_REGION = 5;

export type SupporterDetail = "far" | "near";

/** Ring of a limb or trunk: height, half width, half depth, centre x and z. */
type Ring = readonly [y: number, width: number, depth: number, x?: number, z?: number];

function lofted(rings: readonly Ring[], radial: number, cap: boolean): THREE.BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  for (const [y, width, depth, x = 0, z = 0] of rings)
    for (let side = 0; side < radial; side++) {
      const angle = (side / radial) * Math.PI * 2 + Math.PI / radial;
      positions.push(x + Math.sin(angle) * width, y, z + Math.cos(angle) * depth);
    }
  for (let ring = 1; ring < rings.length; ring++)
    for (let side = 0; side < radial; side++) {
      const next = (side + 1) % radial;
      const a = (ring - 1) * radial + side;
      const b = (ring - 1) * radial + next;
      const c = ring * radial + next;
      const d = ring * radial + side;
      // Rings run upwards or downwards; keep faces outward for both.
      if (rings[ring]![0] > rings[ring - 1]![0]) index.push(a, b, c, a, c, d);
      else index.push(a, c, b, a, d, c);
    }
  if (cap) {
    const top = (rings.length - 1) * radial;
    const up = rings[rings.length - 1]![0] > rings[0]![0];
    for (let side = 1; side < radial - 1; side++)
      if (up) index.push(top, top + side, top + side + 1);
      else index.push(top, top + side + 1, top + side);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A chair and the person using it, in one instance. The vertex shader folds the
 * person away on an empty seat, so attendance costs no draw and no upload.
 * Regions: 0 shirt, 1 skin, 2 trousers, 3 hair and shoes, 4 scarf, 5 chair.
 */
export function bowlSupporterGeometry(detail: SupporterDetail): THREE.BufferGeometry {
  const near = detail === "near";
  const parts: THREE.BufferGeometry[] = [];
  const add = (
    geometry: THREE.BufferGeometry,
    region: number | ((y: number, z: number) => number),
    limb = 0,
    side = 0,
  ) => {
    const position = geometry.getAttribute("position");
    const regions = new Float32Array(position.count);
    const limbs = new Float32Array(position.count * 2);
    for (let i = 0; i < position.count; i++) {
      regions[i] = typeof region === "number" ? region : region(position.getY(i), position.getZ(i));
      limbs[i * 2] = side;
      limbs[i * 2 + 1] = limb;
    }
    geometry.deleteAttribute("uv");
    geometry.setAttribute("crowdRegion", new THREE.BufferAttribute(regions, 1));
    geometry.setAttribute("crowdLimb", new THREE.BufferAttribute(limbs, 2));
    if (!geometry.getAttribute("color"))
      geometry.setAttribute(
        "color",
        new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(1), 3),
      );
    parts.push(geometry);
  };

  add(stadiumChairGeometry(detail).translate(0, -SUPPORTER_ORIGIN, 0), CHAIR_REGION);
  const trunk: Ring[] = near
    ? [
        [-0.3, 0.165, 0.115],
        [-0.16, 0.158, 0.112],
        [0.02, 0.18, 0.122, 0, 0.006],
        [0.17, 0.212, 0.126, 0, 0.004],
        [0.245, 0.205, 0.104],
        [0.29, 0.125, 0.082],
        [0.315, 0.066, 0.064],
      ]
    : [
        [-0.29, 0.165, 0.115],
        [0.16, 0.214, 0.126],
        [0.3, 0.075, 0.07],
      ];
  add(lofted(trunk, near ? 10 : 5, true), 0);
  const skull: Ring[] = near
    ? [
        [0.29, 0.052, 0.056, 0, -0.008],
        [0.345, 0.056, 0.06, 0, -0.002],
        [0.365, 0.07, 0.085, 0, 0.02],
        [0.41, 0.088, 0.105, 0, 0.016],
        [0.47, 0.1, 0.116, 0, 0.008],
        [0.53, 0.1, 0.116],
        [0.58, 0.08, 0.094, 0, -0.004],
        [0.605, 0.04, 0.05, 0, -0.006],
      ]
    : [
        [0.29, 0.064, 0.07],
        [0.44, 0.1, 0.118, 0, 0.01],
        [0.6, 0.062, 0.074],
      ];
  // Hair starts lower at the nape than at the forehead.
  add(lofted(skull, near ? 10 : 5, true), (y, z) =>
    y > (z > 0.03 ? 0.545 : z > -0.02 ? 0.5 : 0.4) ? 3 : 1,
  );
  // What stays when the scene is under pressure; limbs follow in the index.
  const essentialIndices = parts.reduce((total, part) => total + part.index!.count, 0);
  if (near) {
    add(new THREE.ConeGeometry(0.016, 0.045, 4).rotateX(-0.35).translate(0, 0.452, 0.125), 1);
    add(
      lofted(
        [
          [0.235, 0.15, 0.125],
          [0.275, 0.13, 0.12],
          [0.325, 0.088, 0.094],
        ],
        10,
        false,
      ),
      4,
    );
  }
  for (const side of [-1, 1]) {
    // Shoulder and elbow pivots are the ones CROWD_MOTION_GLSL rotates about.
    const arm = near ? 7 : 3;
    add(
      lofted(
        [
          [0.262, near ? 0.05 : 0.062, 0.058, side * 0.196],
          ...(near ? ([[0.15, 0.054, 0.056, side * 0.224]] as const) : []),
          [0.02, 0.046, 0.048, side * 0.245],
        ],
        arm,
        false,
      ),
      0,
      1,
      side,
    );
    add(
      lofted(
        [
          [0.035, 0.042, 0.044, side * 0.245],
          ...(near ? ([[-0.09, 0.036, 0.038, side * 0.262]] as const) : []),
          [-0.2, near ? 0.028 : 0.036, 0.034, side * 0.27, 0.01],
          ...(near ? ([[-0.275, 0.034, 0.022, side * 0.274, 0.016]] as const) : []),
        ],
        arm,
        near,
      ),
      1,
      2,
      side,
    );
    add(
      lofted(
        [
          [-0.25, near ? 0.082 : 0.09, 0.092, side * 0.082],
          ...(near ? ([[-0.38, 0.076, 0.082, side * 0.088]] as const) : []),
          ...(near
            ? ([
                [-0.5, 0.06, 0.066, side * 0.092, 0.004],
                [-0.64, 0.054, 0.06, side * 0.094, -0.006],
              ] as const)
            : []),
          [-0.8, near ? 0.044 : 0.056, near ? 0.05 : 0.07, side * 0.096, near ? 0 : 0.02],
        ],
        near ? 7 : 3,
        false,
      ),
      2,
    );
    if (near)
      add(new THREE.BoxGeometry(0.092, 0.07, 0.24).translate(side * 0.096, -0.803, 0.045), 3);
  }
  const merged = mergeGeometries(parts)!;
  parts.forEach((part) => part.dispose());
  merged.name = `bowl-supporter-${detail}`;
  merged.userData["essentialIndices"] = essentialIndices;
  merged.computeBoundingSphere();
  return merged;
}
