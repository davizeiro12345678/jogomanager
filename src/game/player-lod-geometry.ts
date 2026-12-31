import * as THREE from "three";
import {
  anatomicalLimb,
  anatomicalSection,
  athleticTorsoSurface,
  fittedLimbCover,
  footballThigh,
  footballBoot,
} from "./rig-geometry";
import { sculptedHead } from "./player-sculpt";
import { lowShortsGeometry } from "./player-lod-shorts";
import { LOW_HAIR_FAMILIES, lowHairGeometry } from "./player-lod-hair";
import { articulateLowTorso } from "./player-lod-torso";

function lowSleeve(radial: number, samples: number): THREE.BufferGeometry {
  // Use the existing sleeve batch for a continuous shoulder
  // contour. The inset top enters the deltoid; the cuff stays open.
  return anatomicalSection(
    [
      // Loose hem, then a deltoid that closes just above the joint, where the
      // shirt comes down to meet it. A cap as high as the collar stood beside the
      // neck like a shoulder pad.
      { y: -0.5, width: 0.443, depth: 0.492, centerDepth: 0.005 },
      { y: 0.04, width: 0.44, depth: 0.455 },
      { y: 0.26, width: 0.38, depth: 0.405 },
      { y: 0.42, width: 0.25, depth: 0.28 },
    ],
    radial,
    1,
    "top",
    samples,
  );
}

/** The bare deltoid is wider than the inset cap of the sleeve, and came through
 * it as a ring of skin around the shoulder. Under the cloth it can taper. */
function lowUpperArm(radial: number, samples: number): THREE.BufferGeometry {
  const geometry = anatomicalLimb("upperArm", 1, 0.5, radial, true, samples).translate(0, 0.5, 0);
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const fromShoulder = 0.5 - positions.getY(i);
    const fit = 1 - 0.38 * (1 - THREE.MathUtils.smoothstep(fromShoulder, 0, 0.2));
    positions.setX(i, positions.getX(i) * fit);
    positions.setZ(i, positions.getZ(i) * fit);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/** The old sphere read as a ball stuck on each wrist. Shape the same
 * vertices into a flatter palm, fuller knuckles and curved fingertips. */
function lowHand(radial: number, rows: number) {
  const geometry = new THREE.SphereGeometry(0.5, radial, rows);
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i);
    const grip = THREE.MathUtils.smoothstep(-y, -0.045, 0.455);
    const palm = 1 + Math.exp(-(((y + 0.18) / 0.17) ** 2)) * 0.09;
    positions.setX(i, positions.getX(i) * palm);
    // Longer, slimmer fingers that narrow instead of ending in a mitten.
    positions.setX(i, positions.getX(i) * (1 - grip * 0.16));
    positions.setY(i, y - grip * 0.1);
    positions.setZ(i, positions.getZ(i) * (0.44 + grip * 0.06) + grip * 0.16);
  }
  // The hand unit is that of a real hand, fingers apart: a closed one is slimmer.
  geometry.translate(0, -0.17, 0).scale(0.86, 0.9, 0.86).translate(0, 0.17, 0);
  geometry.computeVertexNormals();
  return geometry;
}

/** Bake anatomical vertex-color AO into distant geometries (0 extra draw calls). */
function bakeVertexColor(
  geometry: THREE.BufferGeometry,
  shadeAt: (x: number, y: number, z: number) => readonly [number, number, number],
): THREE.BufferGeometry {
  const pos = geometry.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [r, g, b] = shadeAt(pos.getX(i), pos.getY(i), pos.getZ(i));
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

/** Multiplies the instance's skin tone. Dark features work on every tone; the
 * whites of the eyes rise above one and settle near the same pale value. */
function distantFace(x: number, y: number, z: number): readonly [number, number, number] {
  const bell = (value: number, centre: number, width: number) =>
    Math.exp(-(((value - centre) / width) ** 2));
  const front = THREE.MathUtils.smoothstep(z / 0.5, 0.25, 0.7);
  const side = Math.abs(x);
  const eye = front * bell(side, 0.17, 0.045) * bell(y, 0.022, 0.02);
  const brow = front * bell(side, 0.18, 0.085) * bell(y, 0.104, 0.018);
  const socket = front * bell(side, 0.17, 0.1) * bell(y, 0.036, 0.06);
  const nose =
    front *
    (bell(side, 0.085, 0.035) * bell(y, -0.11, 0.09) + bell(x, 0, 0.08) * bell(y, -0.23, 0.02));
  const lips = front * bell(x, 0, 0.1) * bell(y, -0.328, 0.026);
  const under = THREE.MathUtils.smoothstep(-y, 0.38, 0.56);
  const base = 1.03 - socket * 0.26 - nose * 0.2 - under * 0.3;
  const dark = 1 - 0.82 * eye - 0.6 * brow;
  return [
    base * dark * (1 - lips * 0.12),
    base * dark * (1 - lips * 0.42),
    base * dark * (1 - lips * 0.38),
  ];
}

/** `ultra` belongs to desktop Alta: the same landmarks, joints and batches with
 * enough samples for round limbs, a modelled face and five fingers' worth of
 * hand. The number of instanced draws does not change. */
export type LowPlayerDetail = "compact" | "standard" | "ultra";

/** Distant bodies use the same anatomical landmarks with one sample per span.
 * At match-camera scale extra intermediate rings add vertices without detail. */
export function createLowPlayerGeometries(
  detail: LowPlayerDetail | boolean = "standard",
): Record<string, THREE.BufferGeometry> {
  const compact = detail === true || detail === "compact";
  const ultra = detail === "ultra";
  const radial = compact ? 6 : ultra ? 12 : 8;
  const samples = ultra ? 2 : 1;
  const geometries: Record<string, THREE.BufferGeometry> = {
    torso: articulateLowTorso(
      athleticTorsoSurface(
        anatomicalSection(
          [
            // The dense shirt hangs outside the shorts, as the articulated one.
            ...(ultra
              ? [
                  { y: -0.635, width: 0.402, depth: 0.475, centerDepth: 0.01 },
                  { y: -0.5, width: 0.4, depth: 0.45, centerDepth: 0.01 },
                ]
              : [{ y: -0.5, width: 0.385, depth: 0.37, centerDepth: 0.015 }]),
            { y: -0.15, width: 0.415, depth: 0.443, centerDepth: -0.02 },
            { y: 0.22, width: 0.475, depth: 0.5, centerDepth: -0.025 },
            // The shoulder line runs out under the sleeve. Where it stopped short, a
            // raised arm left the cap floating beside the shirt.
            { y: 0.365, width: 0.51, depth: 0.43, centerDepth: -0.024 },
            { y: 0.44, width: 0.515, depth: 0.35, centerDepth: -0.018 },
            { y: 0.5, width: 0.2, depth: 0.255 },
          ],
          compact ? 8 : ultra ? 22 : 10,
          1,
          true,
          samples,
        ).translate(0, 0.5, 0),
        0.5,
        1,
      ).translate(0, -0.5, 0),
    ),
    hips: lowShortsGeometry(ultra),
    head: bakeVertexColor(
      sculptedHead({ headR: 0.5, headW: 0.5, headD: 0.5 }, 0, false, false, {
        columns: compact ? 8 : ultra ? 28 : 12,
        rows: compact ? 8 : ultra ? 26 : 14,
      }),
      (x, y, z) => {
        const front = Math.max(0, z / 0.5);
        if (ultra) return distantFace(x, y, z);
        const socket =
          front * (Math.exp(-(((Math.abs(x) - 0.16) / 0.1) ** 2 + (y / 0.09) ** 2)) * 0.18);
        const underChin = THREE.MathUtils.smoothstep(-y, 0.2, 0.56) * 0.18;
        const cheekFlush =
          front * Math.exp(-(((Math.abs(x) - 0.18) / 0.14) ** 2 + ((y + 0.14) / 0.12) ** 2)) * 0.05;
        const base = THREE.MathUtils.clamp(1.02 - socket - underChin, 0.72, 1.04);
        return [base + cheekFlush, base - cheekFlush * 0.25, base - cheekFlush * 0.4];
      },
    ),
    boots: bakeVertexColor(footballBoot(1, 0.5, radial, false, samples), (_x, y, z) => {
      // Dark soleplate & subtle heel-counter shading so distant boots read as real cleats.
      const sole = THREE.MathUtils.smoothstep(-y, 0.12, 0.36);
      const heel = THREE.MathUtils.smoothstep(-z, 0.15, 0.45) * 0.14;
      const v = THREE.MathUtils.lerp(1.0 - heel, 0.26, sole);
      return [v, v, v];
    }),
    arms: bakeVertexColor(lowUpperArm(radial, samples), (_x, y) => {
      const v = 0.92 + Math.cos(y * Math.PI) * 0.08;
      return [v, v, v];
    }),
    forearms: bakeVertexColor(
      anatomicalLimb("forearm", 1, 0.5, radial, true, samples).translate(0, 0.5, 0),
      (_x, y) => {
        const v = 0.92 + Math.cos(y * Math.PI) * 0.08;
        return [v, v, v];
      },
    ),
    // Two longitudinal samples preserve the sculpted thigh silhouette while
    // remaining well below the high LOD triangle budget.
    thighs: bakeVertexColor(
      footballThigh(1, 0.5, radial, ultra ? 4 : 2).translate(0, 0.5, 0),
      (_x, y) => {
        const v = 0.91 + Math.cos(y * Math.PI) * 0.09;
        return [v, v, v];
      },
    ),
    shins: bakeVertexColor(
      anatomicalLimb("calf", 1, 0.5, radial, true, samples).translate(0, 0.5, 0),
      (_x, y) => {
        const v = 0.91 + Math.cos(y * Math.PI) * 0.09;
        return [v, v, v];
      },
    ),
    hands: bakeVertexColor(
      lowHand(compact ? 5 : ultra ? 10 : 6, compact ? 3 : ultra ? 7 : 4),
      (_x, y) => {
        const v = 0.92 + (0.5 - y) * 0.08;
        return [v, v, v];
      },
    ),
    sleeves: bakeVertexColor(lowSleeve(radial, samples), (_x, y) => {
      const cuff = THREE.MathUtils.smoothstep(-y, 0.2, 0.5) * 0.1;
      // The lid of the cap lies in the crook of the shoulder, not in the sun.
      const v = 1.0 - cuff - THREE.MathUtils.smoothstep(y, 0.26, 0.42) * 0.3;
      return [v, v, v];
    }),
    neck: bakeVertexColor(new THREE.CylinderGeometry(0.4, 0.5, 1, radial, 1, compact), (_x, y) => {
      const v = 0.85 + (0.5 - Math.abs(y)) * 0.2;
      return [v, v, v];
    }),
    shadow: new THREE.CircleGeometry(1, 12),
  };
  for (const family of LOW_HAIR_FAMILIES) {
    geometries[family] = bakeVertexColor(lowHairGeometry(family, ultra), (_x, y) => {
      const v = THREE.MathUtils.clamp(0.84 + (y + 0.3) * 0.22, 0.8, 1.04);
      return [v, v, v];
    });
  }
  for (const [name, top] of Object.entries({ socksLow: 0.62, socksMid: 0.38, socksHigh: 0.15 })) {
    geometries[name] = bakeVertexColor(
      fittedLimbCover("calf", 1, 0.5, radial, top, 0.014, 1.035, samples),
      (_x, y) => {
        const band = THREE.MathUtils.smoothstep(y, 0.25, 0.48) * 0.09;
        const v = 0.98 - band;
        return [v, v, v];
      },
    );
  }
  return geometries;
}
