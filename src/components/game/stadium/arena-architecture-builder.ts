import * as THREE from "three";

import { FIELD_X, FIELD_Z } from "@/game/sim";

import { mergeRigParts, rigPart, type RigPart } from "@/game/rig-geometry";
import { stadiumMaterials } from "@/game/stadium-family";

/** Public builder makes the same three-material geometry budget testable. */
export function buildArenaArchitecture(
  rings: number,
  color: string,
  night: boolean,
  family: import("@/game/venue-profile").VenueFamily = "default",
  roof: import("@/game/customStyle").RoofKind = "total",
  /** `modelled` stands bring their own stairs, rails, portals and corners. */
  stands: "boxed" | "modelled" = "boxed",
) {
  const boxed = stands === "boxed";
  rings = THREE.MathUtils.clamp(Math.round(rings), 4, 16);
  const materials = stadiumMaterials(family);
  const concrete = new THREE.MeshStandardMaterial({
    color: night ? materials.concreteNight : materials.concreteDay,
    roughness: 0.94,
    envMapIntensity: 0.26,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: materials.steelColor,
    roughness: Math.max(0.42, materials.steelRoughness),
    metalness: Math.max(0.6, materials.steelMetalness),
    envMapIntensity: 0.48,
  });
  const accent = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.74,
    envMapIntensity: 0.5,
    emissive: color,
    emissiveIntensity: night ? materials.fasciaEmissiveNight : 0.03,
  });
  const parts: RigPart[] = [];
  const cameraSideParts: RigPart[] = [];
  const box = (
    size: [number, number, number],
    position: [number, number, number],
    material: THREE.Material,
    rotation?: [number, number, number],
    cameraSide = false,
  ) =>
    (cameraSide ? cameraSideParts : parts).push(
      rigPart(new THREE.BoxGeometry(...size), material, {
        position,
        ...(rotation ? { rotation } : {}),
      }),
    );
  for (const side of [-1, 1]) {
    for (const lane of boxed ? [-36, 0, 36] : [])
      for (let row = 0; row < rings; row++) {
        const y = 2 + row * 1.45,
          z = side * (FIELD_Z + 7 + row * 1.5);
        box([1.45, 0.035, 1.46], [lane, y + 0.025, z], concrete);
        box([1.45, 0.14, 0.16], [lane, y - 0.02, z - side * 0.62], accent);
        // Supports every three rows retain continuous handrails while
        // freeing triangle budget for corner trusses, vomitories and broadcast gantry.
        if (row % 3 === 0 || row === rings - 1)
          for (const edge of [-1, 1])
            box([0.055, 0.9, 0.055], [lane + edge * 0.77, y + 0.44, z], metal);
        if (row < rings - 1)
          box([0.055, 0.055, 2.1], [lane + 0.77, y + 1.15, z + side * 0.75], metal, [
            -side * 0.768,
            0,
            0,
          ]);
      }
    for (const lane of boxed ? [-24, 24] : [])
      for (let row = 0; row < rings; row++) {
        const y = 2 + row * 1.45,
          x = side * (FIELD_X + 10 + row * 1.5);
        box([1.46, 0.035, 1.45], [x, y + 0.025, lane], concrete);
        box([0.16, 0.14, 1.45], [x - side * 0.62, y - 0.02, lane], accent);
        if (row % 3 === 0 || row === rings - 1)
          box([0.055, 0.9, 0.055], [x, y + 0.44, lane + 0.77], metal);
      }
    const roofY = 2 + rings * 1.45 + 7;
    const outer = 9 + rings * 1.5;
    const covered = roof === "total" || (roof === "parcial" && side === -1);
    if (covered) {
      // The roof edge has a recognisable continuous club-coloured fascia.
      box(
        [FIELD_X * 2 + 36, 0.36, 0.22],
        [0, roofY - 0.32, side * (FIELD_Z + outer - 2)],
        accent,
        undefined,
        side === 1,
      );
      if (roof === "total")
        box(
          [0.22, 0.36, FIELD_Z * 2 + 40],
          [side * (FIELD_X + outer - 2), roofY - 0.32, 0],
          accent,
        );
      for (let i = -5; i <= 5; i++)
        box(
          [0.09, 0.12, 11.2],
          [i * 12, roofY - 0.48, side * (FIELD_Z + outer + 4)],
          metal,
          undefined,
          side === 1,
        );
      // Braced roof bays have depth when viewed from the pitch. All braces
      // remain in the existing metal batch; they need no lights or textures.
      for (let i = -5; i < 5; i++) {
        const center = i * 12 + 6;
        for (const diagonal of [-1, 1])
          box(
            [0.075, 0.075, 16.4],
            [center, roofY - 0.6, side * (FIELD_Z + outer + 4)],
            metal,
            [0, diagonal * 0.82, 0],
            side === 1,
          );
        box(
          [11.9, 0.09, 0.09],
          [center, roofY - 0.65, side * (FIELD_Z + outer - 1)],
          metal,
          undefined,
          side === 1,
        );
      }
    }
    // Inner guardrails, fascia and circulation portals give the concrete
    // bowl a readable scale while keeping every stair tread unobstructed.
    const midRow = Math.floor(rings * 0.52);
    const concourseY = 2 + midRow * 1.45;
    const concourseZ = side * (FIELD_Z + 7 + midRow * 1.5);
    const concourseX = side * (FIELD_X + 10 + midRow * 1.5);
    if (boxed) {
      box([FIELD_X * 2 + 28, 0.22, 0.14], [0, concourseY + 0.08, concourseZ - side * 0.78], accent);
      box([0.14, 0.22, FIELD_Z * 2 + 30], [concourseX - side * 0.78, concourseY + 0.08, 0], accent);
      for (const lane of [-36, 0, 36]) {
        for (const edge of [-1, 1])
          box([0.13, 2.3, 0.22], [lane + edge * 0.92, concourseY + 1.15, concourseZ], metal);
        box([1.96, 0.18, 0.28], [lane, concourseY + 2.32, concourseZ], accent);
      }
      for (const span of [-1, 1]) {
        box(
          [FIELD_X - 2, 0.085, 0.085],
          [span * (FIELD_X / 2 + 1), 2.92, side * (FIELD_Z + 6.3)],
          metal,
        );
        box(
          [FIELD_X - 2, 0.14, 0.18],
          [span * (FIELD_X / 2 + 1), 2.03, side * (FIELD_Z + 6.3)],
          accent,
        );
        for (let post = 0; post < 9; post++)
          box([0.06, 0.85, 0.06], [span * (2 + post * 5.8), 2.47, side * (FIELD_Z + 6.3)], metal);
      }
      // Goal-end seating gets the same protective rails as the long stands.
      const endX = side * (FIELD_X + 8.8);
      for (const span of [-1, 1]) {
        box([0.085, 0.085, FIELD_Z - 3], [endX, 2.92, span * (FIELD_Z / 2 + 2)], metal);
        box([0.18, 0.18, FIELD_Z - 3], [endX, 2.03, span * (FIELD_Z / 2 + 2)], accent);
        for (let post = 0; post < 6; post++)
          box([0.055, 0.85, 0.055], [endX, 2.47, span * (3 + post * 6.0)], metal);
      }
    }
    if (boxed && family === "traditional") {
      for (let lane = -54; lane <= 54; lane += 12)
        box([1.4, 2.8, 0.25], [lane, concourseY + 1.5, concourseZ - side * 0.9], accent);
    }
    if (covered) {
      if (family === "modern" || family === "monumental")
        box(
          [FIELD_X * 2 + 32, 0.66, 0.32],
          [0, roofY - 1.56, side * (FIELD_Z + outer - 1.35)],
          accent,
          undefined,
          side === 1,
        );
      if (family === "grand" || family === "monumental") {
        for (let bay = -5; bay <= 5; bay++) {
          const z = side * (FIELD_Z + outer - 2);
          box([11.8, 1.45, 2.1], [bay * 12, roofY - 4.5, z], metal, undefined, side === 1);
          box([11.8, 0.21, 2.5], [bay * 12, roofY - 5.25, z], accent, undefined, side === 1);
          if (family === "monumental")
            for (const edge of [-1, 1])
              box(
                [0.32, 6.1, 0.3],
                [bay * 12 + edge * 1.3, roofY - 3, z - side * 1.3],
                metal,
                [0, 0, edge * 0.44],
                side === 1,
              );
        }
      }
      if (roof === "total")
        // Goal-end cantilevered roof tie-ribs matching the long-stand steel rhythm.
        for (let i = -3; i <= 3; i++)
          box([11.2, 0.1, 0.09], [side * (FIELD_X + outer + 3.8), roofY - 0.52, i * 11.5], metal);
      // A continuous service fascia and soffit add depth beneath the roof.
      box(
        [FIELD_X * 2 + 30, 0.16, 1.7],
        [0, roofY - 0.8, side * (FIELD_Z + outer - 1)],
        concrete,
        undefined,
        side === 1,
      );
      box(
        [FIELD_X * 2 + 30, 0.07, 0.09],
        [0, roofY - 0.94, side * (FIELD_Z + outer - 1.8)],
        accent,
        undefined,
        side === 1,
      );
    }
    // Braced entrance portals, with recessed lintels and club-colour edges.
    for (const lane of boxed ? [-48, -12, 12, 48] : []) {
      const z = side * (FIELD_Z + 7.1);
      for (const edge of [-1, 1]) {
        box([0.32, 2.6, 1.4], [lane + edge * 1.15, 3.15, z], concrete);
        box([0.06, 2.35, 0.06], [lane + edge * 0.95, 3.1, z - side * 0.75], accent);
      }
      box([2.62, 0.32, 1.4], [lane, 4.48, z], concrete);
      box([2.05, 0.11, 0.08], [lane, 4.26, z - side * 0.75], accent);
    }
  }
  // Midfield overhead broadcast gantry catwalk suspended beneath the far (-Z) fascia.
  const farRoofY = 2 + rings * 1.45 + 7;
  const farOuter = 9 + rings * 1.5;
  if (roof !== "aberto") {
    const gantryZ = -(FIELD_Z + farOuter - 2.65);
    const gantryY = farRoofY - 1.45;
    box([26, 0.12, 1.15], [0, gantryY, gantryZ], metal);
    box([26, 0.07, 0.07], [0, gantryY + 0.95, gantryZ + 0.54], metal);
    box([26, 0.16, 0.1], [0, gantryY + 0.42, gantryZ + 0.56], accent);
    for (const gx of [-11, -4, 4, 11]) {
      box([0.09, 1.35, 0.09], [gx, gantryY + 0.72, gantryZ - 0.45], metal);
    }
    box([4.2, 0.65, 1.3], [0, gantryY + 0.42, gantryZ], concrete);
  }
  // Stepped 45-degree corner risers, recessed corner vomitories, full rear closure
  // walls, and diagonal roof trusses seal all four stadium corners seamlessly.
  const cornerRoofY = farRoofY;
  const cornerWidth = Math.max(23, farOuter * 0.98);
  const midCornerRow = Math.floor(rings * 0.46);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rotY = (sx * sz * Math.PI) / 4;
      if (boxed) {
        for (let row = 0; row < rings; row += 2) {
          const y = 2 + row * 1.45;
          const mx = sx * (FIELD_X + 12.2 + row * 1.45);
          const mz = sz * (FIELD_Z + 10.2 + row * 1.45);
          box([cornerWidth, 2.95, 3.2], [mx, y, mz], concrete, [0, rotY, 0]);
          if (row % 4 === 0 || row >= rings - 2) {
            box([cornerWidth, 0.2, 0.22], [mx - sx * 0.95, y + 1.25, mz - sz * 0.95], accent, [
              0,
              rotY,
              0,
            ]);
          }
        }
        // Recessed corner vomitory portal frame on the mid-tier diagonal
        const vomY = 2 + midCornerRow * 1.45 + 1.5;
        const vomX = sx * (FIELD_X + 11.4 + midCornerRow * 1.45);
        const vomZ = sz * (FIELD_Z + 9.4 + midCornerRow * 1.45);
        for (const sideOff of [-1.45, 1.45]) {
          const vx = Math.cos(rotY) * sideOff;
          const vz = -Math.sin(rotY) * sideOff;
          box([0.34, 2.7, 1.6], [vomX + vx, vomY, vomZ + vz], concrete, [0, rotY, 0]);
        }
        box([3.3, 0.34, 1.6], [vomX, vomY + 1.42, vomZ], concrete, [0, rotY, 0]);
        box([2.7, 0.14, 0.14], [vomX - sx * 0.72, vomY + 1.2, vomZ - sz * 0.72], accent, [
          0,
          rotY,
          0,
        ]);
      }

      // Architectural dark-steel corner screen + club frieze bridging top terrace
      // to roof canopy without flat untextured grey concrete slabs at corners.
      if (roof !== "total") continue;
      if (boxed) {
        const topY = 2 + rings * 1.45 + 3.4;
        const topX = sx * (FIELD_X + 12.6 + rings * 1.45);
        const topZ = sz * (FIELD_Z + 10.6 + rings * 1.45);
        box([cornerWidth + 4.5, 7.6, 1.1], [topX, topY, topZ], metal, [0, rotY, 0]);
        box(
          [cornerWidth + 4.2, 0.36, 0.24],
          [topX - sx * 0.62, cornerRoofY - 1.15, topZ - sz * 0.62],
          accent,
          [0, rotY, 0],
        );
        for (const offset of [-7.5, 0, 7.5]) {
          const dx = Math.cos(rotY) * offset;
          const dz = -Math.sin(rotY) * offset;
          box([0.28, 6.4, 0.42], [topX + dx, cornerRoofY - 3.3, topZ + dz], metal, [0, rotY, 0]);
        }
      }
      // 45-degree diagonal corner roof trusses & inner club fascia chord
      const trussX = sx * (FIELD_X + farOuter + 1.8);
      const trussZ = sz * (FIELD_Z + farOuter + 1.8);
      box(
        [cornerWidth + 6.5, 0.34, 0.24],
        [trussX - sx * 3.6, cornerRoofY - 0.36, trussZ - sz * 3.6],
        accent,
        [0, rotY, 0],
      );
      box(
        [cornerWidth + 6.5, 0.18, 0.22],
        [trussX - sx * 2.2, cornerRoofY - 0.68, trussZ - sz * 2.2],
        metal,
        [0, rotY, 0],
      );
      box(
        [cornerWidth + 5.0, 0.16, 0.2],
        [trussX + sx * 1.2, cornerRoofY - 1.18, trussZ + sz * 1.2],
        metal,
        [0, rotY, 0],
      );
    }
  }
  const meshes = mergeRigParts(parts);
  // Separate the camera-facing +Z roof fascia and braces from permanently
  // visible seating/portals so they can follow the same camera occlusion
  // predicate as StadiumRoof without changing the established TV framing.
  const cameraSideMeshes = mergeRigParts(cameraSideParts);
  return { meshes, cameraSideMeshes, materials: [concrete, metal, accent] };
}
