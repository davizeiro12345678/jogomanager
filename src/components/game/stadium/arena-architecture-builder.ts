import * as THREE from "three";

import { FIELD_X, FIELD_Z } from "@/game/sim";

import { mergeRigParts, rigPart, type RigPart } from "@/game/rig-geometry";

/** Public builder makes the same three-material geometry budget testable. */
export function buildArenaArchitecture(rings: number, color: string, night: boolean) {
  rings = THREE.MathUtils.clamp(Math.round(rings), 4, 16);
  const concrete = new THREE.MeshStandardMaterial({
    color: "#7c817e",
    roughness: 0.95,
    envMapIntensity: 0.35,
  });
  const metal = new THREE.MeshStandardMaterial({
    color: "#abb3b8",
    roughness: 0.48,
    metalness: 0.65,
    envMapIntensity: 0.85,
  });
  const accent = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.74,
    envMapIntensity: 0.5,
    emissive: color,
    emissiveIntensity: night ? 0.3 : 0.03,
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
    for (const lane of [-36, 0, 36])
      for (let row = 0; row < rings; row++) {
        const y = 2 + row * 1.45,
          z = side * (FIELD_Z + 7 + row * 1.5);
        box([1.45, 0.035, 1.46], [lane, y + 0.025, z], concrete);
        box([1.45, 0.14, 0.16], [lane, y - 0.02, z - side * 0.62], accent);
        // Supports every two rows retain the continuous handrails while
        // freeing the fixed triangle budget for the goal-end and portals.
        if (row % 2 === 0 || row === rings - 1)
          for (const edge of [-1, 1])
            box([0.055, 0.9, 0.055], [lane + edge * 0.77, y + 0.44, z], metal);
        if (row < rings - 1)
          box([0.055, 0.055, 2.1], [lane + 0.77, y + 1.15, z + side * 0.75], metal, [
            -side * 0.768,
            0,
            0,
          ]);
      }
    for (const lane of [-24, 24])
      for (let row = 0; row < rings; row++) {
        const y = 2 + row * 1.45,
          x = side * (FIELD_X + 10 + row * 1.5);
        box([1.46, 0.035, 1.45], [x, y + 0.025, lane], concrete);
        box([0.16, 0.14, 1.45], [x - side * 0.62, y - 0.02, lane], accent);
        if (row % 2 === 0 || row === rings - 1)
          box([0.055, 0.9, 0.055], [x, y + 0.44, lane + 0.77], metal);
      }
    const roofY = 2 + rings * 1.45 + 7;
    const outer = 9 + rings * 1.5;
    // The roof edge has a recognisable continuous club-coloured fascia.
    box(
      [FIELD_X * 2 + 36, 0.36, 0.22],
      [0, roofY - 0.32, side * (FIELD_Z + outer - 2)],
      accent,
      undefined,
      side === 1,
    );
    box([0.22, 0.36, FIELD_Z * 2 + 40], [side * (FIELD_X + outer - 2), roofY - 0.32, 0], accent);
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
    // Inner guardrails, fascia and circulation portals give the concrete
    // bowl a readable scale while keeping every stair tread unobstructed.
    const midRow = Math.floor(rings * 0.52);
    const concourseY = 2 + midRow * 1.45;
    const concourseZ = side * (FIELD_Z + 7 + midRow * 1.5);
    const concourseX = side * (FIELD_X + 10 + midRow * 1.5);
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
      for (let post = 0; post < 11; post++)
        box([0.06, 0.85, 0.06], [span * (2 + post * 4.7), 2.47, side * (FIELD_Z + 6.3)], metal);
    }
    // Goal-end seating gets the same protective rails as the long stands.
    const endX = side * (FIELD_X + 8.8);
    for (const span of [-1, 1]) {
      box([0.085, 0.085, FIELD_Z - 3], [endX, 2.92, span * (FIELD_Z / 2 + 2)], metal);
      box([0.18, 0.18, FIELD_Z - 3], [endX, 2.03, span * (FIELD_Z / 2 + 2)], accent);
      for (let post = 0; post < 8; post++)
        box([0.055, 0.85, 0.055], [endX, 2.47, span * (3 + post * 4.3)], metal);
    }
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
    // Braced entrance portals, with recessed lintels and club-colour edges.
    for (const lane of [-48, -12, 12, 48]) {
      const z = side * (FIELD_Z + 7.1);
      for (const edge of [-1, 1]) {
        box([0.32, 2.6, 1.4], [lane + edge * 1.15, 3.15, z], concrete);
        box([0.06, 2.35, 0.06], [lane + edge * 0.95, 3.1, z - side * 0.75], accent);
      }
      box([2.62, 0.32, 1.4], [lane, 4.48, z], concrete);
      box([2.05, 0.11, 0.08], [lane, 4.26, z - side * 0.75], accent);
    }
  }
  // Stepped 45-degree corner risers & club fascia ribbons close all four stadium
  // corners along the natural bowl slope inside the three architectural draws.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const rotY = (sx * sz * Math.PI) / 4;
      for (let row = 0; row < rings; row += 2) {
        const y = 2 + row * 1.45;
        const mx = sx * (FIELD_X + 12.2 + row * 1.45);
        const mz = sz * (FIELD_Z + 10.2 + row * 1.45);
        box([19, 2.9, 3.0], [mx, y, mz], concrete, [0, rotY, 0]);
        if (row % 4 === 0 || row >= rings - 2) {
          box([19, 0.2, 0.22], [mx - sx * 0.9, y + 1.25, mz - sz * 0.9], accent, [0, rotY, 0]);
        }
      }
      const topY = 2 + rings * 1.45 + 1.4;
      const topX = sx * (FIELD_X + 12.2 + rings * 1.45);
      const topZ = sz * (FIELD_Z + 10.2 + rings * 1.45);
      box([19.5, 2.8, 1.2], [topX, topY, topZ], concrete, [0, rotY, 0]);
      for (const offset of [-6.5, 0, 6.5]) {
        const dx = Math.cos(rotY) * offset;
        const dz = -Math.sin(rotY) * offset;
        box([0.24, 5.2, 0.36], [topX + dx, topY + 2.2, topZ + dz], metal, [0, rotY, 0]);
      }
    }
  }
  const meshes = mergeRigParts(parts);
  // Separate the camera-facing +Z roof fascia and braces from permanently
  // visible seating/portals so they can follow the same camera occlusion
  // predicate as StadiumRoof without changing the established TV framing.
  const cameraSideMeshes = mergeRigParts(cameraSideParts);
  return { meshes, cameraSideMeshes, materials: [concrete, metal, accent] };
}
