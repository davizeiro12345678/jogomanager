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
      { y: -0.5, width: 0.48, depth: 0.46, centerDepth: 0.02 },
      { y: 0.5, width: 0.43, depth: 0.44, centerDepth: -0.035 },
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
    const grip = THREE.MathUtils.smoothstep(-y, -0.1, 0.48);
    const palm = 1 + Math.exp(-(((y + 0.18) / 0.17) ** 2)) * 0.09;
    positions.setX(i, positions.getX(i) * palm);
    positions.setZ(i, positions.getZ(i) * (0.53 + grip * 0.12) + grip * 0.16);
  }
  geometry.computeVertexNormals();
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
            { y: 0.38, width: 0.465, depth: 0.405, centerDepth: -0.024 },
            { y: 0.5, width: 0.235, depth: 0.25 },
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
    head: sculptedHead({ headR: 0.5, headW: 0.5, headD: 0.5 }, 0, false, false, {
      columns: compact ? 8 : 12,
      rows: compact ? 8 : 14,
    }),
    boots: footballBoot(1, 0.5, radial, false, 1),
    arms: anatomicalLimb("upperArm", 1, 0.5, radial, true, 1).translate(0, 0.5, 0),
    forearms: anatomicalLimb("forearm", 1, 0.5, radial, true, 1).translate(0, 0.5, 0),
    // Two longitudinal samples preserve the sculpted thigh silhouette while
    // remaining well below the high LOD triangle budget.
    thighs: footballThigh(1, 0.5, radial, 2).translate(0, 0.5, 0),
    shins: anatomicalLimb("calf", 1, 0.5, radial, true, 1).translate(0, 0.5, 0),
    hands: lowHand(radial, compact ? 4 : 6),
    sleeves: lowSleeve(radial),
    neck: new THREE.CylinderGeometry(0.4, 0.5, 1, radial),
    shadow: new THREE.CircleGeometry(1, 12),
  };
  for (const family of LOW_HAIR_FAMILIES) geometries[family] = lowHairGeometry(family);
  for (const [name, top] of Object.entries({ socksLow: 0.62, socksMid: 0.38, socksHigh: 0.15 }))
    geometries[name] = fittedLimbCover("calf", 1, 0.5, radial, top, 0.014, 1.035, 1);
  return geometries;
}
