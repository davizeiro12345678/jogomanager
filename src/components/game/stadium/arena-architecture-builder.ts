import * as THREE from "three";

import { FIELD_X, FIELD_Z } from "@/game/sim";

import { mergeRigParts, rigPart, type RigPart } from "@/game/rig-geometry";
import { stadiumMaterials } from "@/game/stadium-family";
import { roofOverhang, stadiumRoofStructure } from "@/game/stadium-structure";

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
  const total = roof === "total";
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
    const covered = total || (roof === "parcial" && side === -1);
    const over = roofOverhang(rings);
    if (covered) {
      // A deep steel fascia with one thin club line closes the roof's edge.
      const near = side === 1;
      const edgeZ = side * (FIELD_Z + outer - 2 - over);
      // The full ring stops at its corners; one covered stand ends with the stand.
      const length = FIELD_X * 2 + outer * 2 - (total ? over * 2 : 0);
      box([length, 1.7, 0.26], [0, roofY - 0.52, edgeZ], metal, undefined, near);
      box([length, 0.3, 0.1], [0, roofY - 1.1, edgeZ - side * 0.16], accent, undefined, near);
      if (total) {
        const edgeX = side * (FIELD_X + outer - 2 - over);
        const width = FIELD_Z * 2 + outer * 2 - over * 2;
        box([0.26, 1.7, width], [edgeX, roofY - 0.52, 0], metal);
        box([0.1, 0.3, width], [edgeX - side * 0.16, roofY - 1.1, 0], accent);
      }
      // Beams and crossed braces of each bay hang under the ceiling.
      const depth = (total ? 11.2 : 6) + over;
      const middle = side * (FIELD_Z + outer - 1.6 - over + depth / 2);
      if (!total) {
        parts.push(rigPart(stadiumRoofStructure(rings, FIELD_X, FIELD_Z, "far"), metal));
        box([length, 0.36, depth], [0, roofY, middle], concrete);
      }
      for (let i = -5; i <= 5; i++)
        box([0.2, 0.55, depth], [i * 12, roofY - 0.72, middle], metal, undefined, near);
      for (let i = -5; i < 5; i++)
        for (const diagonal of [-1, 1])
          box(
            [0.09, 0.09, Math.hypot(12, depth)],
            [i * 12 + 6, roofY - 0.6, middle],
            metal,
            [0, diagonal * Math.atan2(12, depth), 0],
            near,
          );
      // Size shows in the roof: newer arenas close the fascia with a second line.
      if (family === "modern" || family === "monumental")
        box([length, 0.2, 0.1], [0, roofY + 0.16, edgeZ - side * 0.16], accent, undefined, near);
      // Older grounds trim theirs with a row of painted boards, one short, one long.
      if (family === "traditional")
        for (let i = 0; i < length / 2; i++) {
          const drop = i % 2 ? 0.4 : 0.7;
          const x = 1 - length / 2 + i * 2;
          box([1.6, drop, 0.1], [x, roofY - 1.37 - drop / 2, edgeZ], accent, undefined, near);
        }
      if (family === "grand" || family === "monumental") {
        // Wide roofs carry a lattice under the fascia, hung from every beam. Painted, not
        // bare: thin bright steel would sparkle under the floodlights.
        const drop = 2.6;
        const top = roofY - 1;
        const z = edgeZ + side * 0.5;
        box([108.4, 0.26, 0.26], [0, top - drop, z], concrete, undefined, near);
        for (let i = -10; i < 10; i++)
          box(
            [Math.hypot(6, drop), 0.15, 0.15],
            [i * 6 + 3, top - drop / 2, z],
            concrete,
            [0, 0, Math.atan2(i % 2 ? drop : -drop, 6)],
            near,
          );
        // The largest also prop it back to where the bay's braces cross.
        const back = 5.5 + over / 2;
        const rise = drop + 0.4;
        if (family === "monumental")
          for (let i = -5; i < 5; i++)
            box(
              [0.18, 0.18, Math.hypot(back, rise)],
              [i * 12 + 6, roofY - 0.6 - rise / 2, z + (side * back) / 2],
              concrete,
              [-side * Math.atan2(rise, back), 0, 0],
              near,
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
      // Bare metal: in the club's glowing colour these two crossed the crowd.
      box([FIELD_X * 2 + 28, 0.22, 0.14], [0, concourseY + 0.08, concourseZ - side * 0.78], metal);
      box([0.14, 0.22, FIELD_Z * 2 + 30], [concourseX - side * 0.78, concourseY + 0.08, 0], metal);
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
    if (total)
      for (let i = -4; i <= 4; i++)
        box(
          [11.2 + over, 0.55, 0.2],
          [side * (FIELD_X + outer + 4 - over / 2), roofY - 0.72, i * 11.5],
          metal,
        );
    // Entrance portals: dark blocks under a club-colour lintel, clear of the
    // supporters' cloths (see BOXED_BANNERS).
    for (const lane of boxed ? [-55, -12, 12, 55] : []) {
      const z = side * (FIELD_Z + 7.1);
      box([2.62, 2.6, 1.4], [lane, 3.18, z], metal);
      box([2.62, 0.16, 0.08], [lane, 4.34, z - side * 0.72], accent);
      // The way in: facing the ground, no lamp or sun ever reaches it.
      const mouth = new THREE.PlaneGeometry(1.9, 2.1).rotateY(side > 0 ? Math.PI : 0);
      for (let i = 0; i < 4; i++) mouth.getAttribute("normal").setXYZ(i, 0, -1, 0);
      parts.push(rigPart(mouth, metal, { position: [lane, 3.05, z - side * 0.72] }));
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
        // Corner portal on the mid-tier diagonal, like the ones of the long sides.
        const portalY = 2 + midCornerRow * 1.45 + 1.5;
        const portalX = sx * (FIELD_X + 11.4 + midCornerRow * 1.45);
        const portalZ = sz * (FIELD_Z + 9.4 + midCornerRow * 1.45);
        const turn: [number, number, number] = [0, rotY, 0];
        box([3.2, 2.7, 1.6], [portalX, portalY, portalZ], metal, turn);
        box(
          [3.2, 0.16, 0.08],
          [portalX - sx * 0.58, portalY + 1.2, portalZ - sz * 0.58],
          accent,
          turn,
        );
      }

      // Architectural dark-steel corner screen + club frieze bridging top terrace
      // to roof canopy without flat untextured grey concrete slabs at corners.
      if (!total) continue;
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
      const over = roofOverhang(rings);
      const trussX = sx * (FIELD_X + farOuter + 1.8 - over);
      const trussZ = sz * (FIELD_Z + farOuter + 1.8 - over);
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
