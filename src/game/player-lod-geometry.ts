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

function lowSleeve(radial: number): THREE.BufferGeometry {
  // Use the existing sleeve batch for a continuous shoulder
  // contour. The inset top enters the deltoid; the cuff stays open.
  return anatomicalSection(
    [
      // Loose hem, then a deltoid that slopes into the neckline. The former
      // near-full width at the cap drew football shoulder pads from distance.
      { y: -0.5, width: 0.475, depth: 0.485, centerDepth: 0.01 },
      { y: 0.06, width: 0.445, depth: 0.455 },
      { y: 0.3, width: 0.335, depth: 0.35 },
      { y: 0.5, width: 0.095, depth: 0.12 },
    ],
    radial,
    1,
    "top",
    1,
  );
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

/** Distant bodies use the same anatomical landmarks with one sample per span.
 * At match-camera scale extra intermediate rings add vertices without detail. */
export function createLowPlayerGeometries(compact = false): Record<string, THREE.BufferGeometry> {
  const radial = compact ? 6 : 8;
  const geometries: Record<string, THREE.BufferGeometry> = {
    torso: articulateLowTorso(
      athleticTorsoSurface(
        anatomicalSection(
          [
            { y: -0.5, width: 0.385, depth: 0.37, centerDepth: 0.015 },
            { y: -0.15, width: 0.415, depth: 0.443, centerDepth: -0.02 },
            { y: 0.22, width: 0.475, depth: 0.5, centerDepth: -0.025 },
            { y: 0.365, width: 0.48, depth: 0.43, centerDepth: -0.024 },
            { y: 0.44, width: 0.365, depth: 0.345, centerDepth: -0.018 },
            { y: 0.5, width: 0.175, depth: 0.255 },
          ],
          compact ? 8 : 10,
          1,
          true,
          1,
        ).translate(0, 0.5, 0),
        0.5,
        1,
      ).translate(0, -0.5, 0),
    ),
    hips: lowShortsGeometry(),
    head: bakeVertexColor(
      sculptedHead({ headR: 0.5, headW: 0.5, headD: 0.5 }, 0, false, false, {
        columns: compact ? 8 : 12,
        rows: compact ? 8 : 14,
      }),
      (x, y, z) => {
        const front = Math.max(0, z / 0.5);
        const socket =
          front *
          (Math.exp(-(((Math.abs(x) - 0.16) / 0.1) ** 2 + ((y - 0.05) / 0.09) ** 2)) * 0.18);
        const underChin = THREE.MathUtils.smoothstep(-y, 0.2, 0.56) * 0.18;
        const cheekFlush =
          front * Math.exp(-(((Math.abs(x) - 0.18) / 0.14) ** 2 + ((y + 0.08) / 0.12) ** 2)) * 0.05;
        const base = THREE.MathUtils.clamp(1.02 - socket - underChin, 0.72, 1.04);
        return [base + cheekFlush, base - cheekFlush * 0.25, base - cheekFlush * 0.4];
      },
    ),
    boots: bakeVertexColor(footballBoot(1, 0.5, radial, false, 1), (_x, y, z) => {
      // Dark soleplate & subtle heel-counter shading so distant boots read as real cleats.
      const sole = THREE.MathUtils.smoothstep(-y, 0.12, 0.36);
      const heel = THREE.MathUtils.smoothstep(-z, 0.15, 0.45) * 0.14;
      const v = THREE.MathUtils.lerp(1.0 - heel, 0.26, sole);
      return [v, v, v];
    }),
    arms: bakeVertexColor(
      anatomicalLimb("upperArm", 1, 0.5, radial, true, 1).translate(0, 0.5, 0),
      (_x, y) => {
        const v = 0.92 + Math.cos(y * Math.PI) * 0.08;
        return [v, v, v];
      },
    ),
    forearms: bakeVertexColor(
      anatomicalLimb("forearm", 1, 0.5, radial, true, 1).translate(0, 0.5, 0),
      (_x, y) => {
        const v = 0.92 + Math.cos(y * Math.PI) * 0.08;
        return [v, v, v];
      },
    ),
    // Two longitudinal samples preserve the sculpted thigh silhouette while
    // remaining well below the high LOD triangle budget.
    thighs: bakeVertexColor(footballThigh(1, 0.5, radial, 2).translate(0, 0.5, 0), (_x, y) => {
      const v = 0.91 + Math.cos(y * Math.PI) * 0.09;
      return [v, v, v];
    }),
    shins: bakeVertexColor(
      anatomicalLimb("calf", 1, 0.5, radial, true, 1).translate(0, 0.5, 0),
      (_x, y) => {
        const v = 0.91 + Math.cos(y * Math.PI) * 0.09;
        return [v, v, v];
      },
    ),
    hands: bakeVertexColor(lowHand(compact ? 5 : 6, compact ? 3 : 4), (_x, y) => {
      const v = 0.92 + (0.5 - y) * 0.08;
      return [v, v, v];
    }),
    sleeves: bakeVertexColor(lowSleeve(radial), (_x, y) => {
      const cuff = THREE.MathUtils.smoothstep(-y, 0.2, 0.5) * 0.1;
      const v = 1.0 - cuff;
      return [v, v, v];
    }),
    neck: bakeVertexColor(new THREE.CylinderGeometry(0.4, 0.5, 1, radial, 1, compact), (_x, y) => {
      const v = 0.85 + (0.5 - Math.abs(y)) * 0.2;
      return [v, v, v];
    }),
    shadow: new THREE.CircleGeometry(1, 12),
  };
  for (const family of LOW_HAIR_FAMILIES) {
    geometries[family] = bakeVertexColor(lowHairGeometry(family), (_x, y) => {
      const v = THREE.MathUtils.clamp(0.84 + (y + 0.3) * 0.22, 0.8, 1.04);
      return [v, v, v];
    });
  }
  for (const [name, top] of Object.entries({ socksLow: 0.62, socksMid: 0.38, socksHigh: 0.15 })) {
    geometries[name] = bakeVertexColor(
      fittedLimbCover("calf", 1, 0.5, radial, top, 0.014, 1.035, 1),
      (_x, y) => {
        const band = THREE.MathUtils.smoothstep(y, 0.25, 0.48) * 0.09;
        const v = 0.98 - band;
        return [v, v, v];
      },
    );
  }
  return geometries;
}
