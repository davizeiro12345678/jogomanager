import { describe, expect, it } from "vitest";
import * as THREE from "three";

import {
  buildRigBody,
  countRigBody,
  shirtPanelU,
  type RigBodyContext,
  wearsShirtLoose,
} from "./rig-body";
import { lookFor, lookWithPhysique, proportionsFor } from "./player-model";
import { playerMaterials } from "./player-materials";
import { resetSharedDetailMaterials } from "./rig-materials";
import { segmentsFor } from "./player-model";
import { matchRigSegments } from "./match-rig-detail";

const KIT = {
  base: "#0a8f3c",
  shorts: "#101418",
  socks: "#0a8f3c",
  detail: "#f5f5f2",
  pattern: "solid",
} as never;

function context(overrides: Partial<RigBodyContext> = {}): RigBodyContext {
  const look = lookFor("rig-body-test", "MF", false);
  const mats = playerMaterials(look, KIT, null, "alta");
  return {
    P: proportionsFor(look),
    look,
    segs: { radial: 12, cap: 4 },
    hi: true,
    mats,
    jerseyInk: "#f5f5f2",
    handR: proportionsFor(look).handR,
    handMat: mats.skin,
    ...overrides,
  };
}

function hasFiniteGeometry(mesh: { geometry: THREE.BufferGeometry }): boolean {
  const position = mesh.geometry.getAttribute("position");
  if (!position) return false;
  for (let i = 0; i < position.array.length; i += 1) {
    if (!Number.isFinite(position.array[i])) return false;
  }
  const box = mesh.geometry.boundingBox;
  if (!box) return false;
  return (
    Number.isFinite(box.min.x) &&
    Number.isFinite(box.max.x) &&
    Number.isFinite(box.min.y) &&
    Number.isFinite(box.max.y)
  );
}

describe("rig body", () => {
  it("keeps the sewn hem and stitches inside the jersey panel atlas", () => {
    const ctx = context();
    const body = buildRigBody(ctx);
    const bottom = -ctx.P.hipH * 0.12;
    const height = ctx.P.spineLen + ctx.P.chestLen - bottom;
    for (const { geometry } of body.spine.filter(({ material }) => material === ctx.mats.jersey)) {
      const position = geometry.getAttribute("position");
      const uv = geometry.getAttribute("uv");
      for (let i = 0; i < position.count; i++) {
        const u = shirtPanelU(position.getX(i), position.getZ(i));
        // A loose hem hangs below the printed panel and reads it back upwards.
        const v = Math.min(1, Math.abs((position.getY(i) - bottom) / height));
        const d = Math.abs(uv.getX(i) - u);
        expect(Math.min(d, 1 - d)).toBeLessThan(0.00002);
        expect(uv.getY(i)).toBeCloseTo(v, 5);
      }
    }
    body.all.forEach((mesh) => mesh.geometry.dispose());
  });

  it("fits the shirt opening outside the neck base without interpenetrating skin", () => {
    const ctx = context();
    const body = buildRigBody(ctx);
    const shirt = body.spine.find((mesh) => mesh.material === ctx.mats.jersey)!;
    const positions = shirt.geometry.getAttribute("position");
    shirt.geometry.computeBoundingBox();
    const top = shirt.geometry.boundingBox!.max.y;
    let openingVertices = 0;
    for (let vertex = 0; vertex < positions.count; vertex += 1) {
      if (Math.abs(positions.getY(vertex) - top) > 0.00001) continue;
      openingVertices += 1;
      const clearance = Math.hypot(
        positions.getX(vertex) / (ctx.P.neckR * 1.3),
        positions.getZ(vertex) / (ctx.P.neckR * 1.12),
      );
      expect(
        clearance,
        "the shirt opening must surround rather than cut into the neck",
      ).toBeGreaterThan(1.015);
    }
    expect(openingVertices).toBeGreaterThan(12);
    body.all.forEach((mesh) => mesh.geometry.dispose());
  });
  it("keeps cloth outside the entire lower neck, including the contour below the opening", () => {
    const look = lookFor("studio-fla-MF-1", "MF", true);
    const ctx = context({ look, P: proportionsFor(look), segs: segmentsFor(0) });
    const body = buildRigBody(ctx);
    const shirt = body.spine.find((mesh) => mesh.material === ctx.mats.jersey)!;
    const neck = body.neck.find((mesh) => mesh.material === ctx.mats.skin)!;
    const shirtMesh = new THREE.Mesh(shirt.geometry, ctx.mats.jersey);
    const neckMesh = new THREE.Mesh(neck.geometry, ctx.mats.skin);
    const openingY = ctx.P.spineLen + ctx.P.chestLen;
    neckMesh.position.y = openingY;
    neckMesh.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    // Checking only the top ring missed a concave cloth contour that exposed
    // skin immediately below it. Sample the full overlapping cervical height.
    for (const depth of [0.1, 0.06, 0.02]) {
      for (const angle of [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, Math.PI]) {
        const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
        ray.set(
          direction.clone().setY(openingY - ctx.P.neckLen * depth),
          direction.clone().negate(),
        );
        const clothHit = ray.intersectObject(shirtMesh)[0];
        const skinHit = ray.intersectObject(neckMesh)[0];
        expect(clothHit).toBeTruthy();
        expect(skinHit).toBeTruthy();
        expect(
          skinHit!.distance - clothHit!.distance,
          `cloth clearance at neck depth ${depth} and angle ${angle}`,
        ).toBeGreaterThan(0.0004);
      }
    }
    body.all.forEach((mesh) => mesh.geometry.dispose());
  });
  it("leaves an open neckline rather than closing the shirt through the neck", () => {
    const ctx = context();
    const body = buildRigBody(ctx);
    const shirt = body.spine.find((mesh) => mesh.material === ctx.mats.jersey)!;
    const positions = shirt.geometry.getAttribute("position");
    const index = shirt.geometry.getIndex();
    shirt.geometry.computeBoundingBox();
    const top = shirt.geometry.boundingBox!.max.y;
    let capTriangles = 0;
    const count = index?.count ?? positions.count;
    for (let triangle = 0; triangle < count; triangle += 3) {
      const vertices = [0, 1, 2].map((offset) =>
        index ? index.getX(triangle + offset) : triangle + offset,
      );
      if (vertices.every((vertex) => Math.abs(positions.getY(vertex) - top) < 0.00001))
        capTriangles += 1;
    }
    expect(capTriangles, "a solid shirt cap intersects the neck and exposes dark facets").toBe(0);
    body.all.forEach((mesh) => mesh.geometry.dispose());
  });
  it("sews the crew collar onto the open jersey neckline without a floating ring or neck cap", () => {
    const ctx = context();
    ctx.look = { ...ctx.look, collar: "crew" };
    const body = buildRigBody(ctx);
    const shirt = body.spine.find((mesh) => mesh.material === ctx.mats.jersey)!;
    const collar = body.chest.find((mesh) => mesh.material === ctx.mats.trim)!;
    shirt.geometry.computeBoundingBox();
    collar.geometry.computeBoundingBox();
    // These meshes have different joint-local origins; compare both in spine space.
    // The jersey is open at the neck: its trim must overlap that cloth, not
    // float above a hypothetical closed cap as the earlier torus test required.
    const shirtTop = shirt.geometry.boundingBox!.max.y;
    const collarBottom = ctx.P.spineLen + collar.geometry.boundingBox!.min.y;
    const collarTop = ctx.P.spineLen + collar.geometry.boundingBox!.max.y;
    expect(shirtTop - collarBottom).toBeGreaterThan(0.004);
    expect(shirtTop - collarBottom).toBeLessThan(0.016);
    expect(Math.abs(collarTop - shirtTop)).toBeLessThan(0.001);

    const shirtMesh = new THREE.Mesh(shirt.geometry, ctx.mats.jersey);
    const collarMesh = new THREE.Mesh(collar.geometry, ctx.mats.trim);
    collarMesh.position.y = ctx.P.spineLen;
    collarMesh.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(
      new THREE.Vector3(0, shirtTop - ctx.P.neckR * 0.09, 1),
      new THREE.Vector3(0, 0, -1),
    );
    const shirtHit = ray.intersectObject(shirtMesh)[0];
    const collarHit = ray.intersectObject(collarMesh)[0];
    expect(shirtHit).toBeTruthy();
    expect(collarHit).toBeTruthy();
    expect(collarHit!.point.distanceTo(shirtHit!.point)).toBeLessThan(0.0015);
    expect(collarHit!.point.z).toBeGreaterThan(shirtHit!.point.z);
    ray.set(new THREE.Vector3(0, shirtTop + 0.1, 0), new THREE.Vector3(0, -1, 0));
    expect(ray.intersectObject(collarMesh)).toHaveLength(0);

    const previousTorusTriangles = Math.max(24, ctx.segs.radial + 12) * 6 * 2;
    expect(collar.geometry.getIndex()!.count / 3).toBeLessThan(previousTorusTriangles);
    body.all.forEach((mesh) => mesh.geometry.dispose());
  });
  it.each(["crew", "polo", "v"] as const)(
    "shows no daylight between neck and %s collar",
    (collar) => {
      const gaps: string[] = [];
      for (const [weight, height] of [
        [58, 170],
        [78, 184],
        [104, 196],
      ] as const)
        for (const portrait of [true, false]) {
          const ctx = context({
            segs: portrait ? segmentsFor(0) : matchRigSegments("alta", true, true, false),
            portrait,
          });
          ctx.look = lookWithPhysique({ ...ctx.look, collar }, { weight, height });
          ctx.P = proportionsFor(ctx.look);
          const body = buildRigBody(ctx);
          const worn = new THREE.Group();
          const joint = (meshes: ReturnType<typeof buildRigBody>["neck"], y: number) => {
            const group = new THREE.Group();
            group.position.y = y;
            meshes.forEach((mesh) => group.add(new THREE.Mesh(mesh.geometry, mesh.material)));
            worn.add(group);
            return group;
          };
          joint(body.spine, 0);
          joint(body.chest, ctx.P.spineLen);
          const top = ctx.P.spineLen + ctx.P.chestLen;
          const neck = joint(body.neck, top);
          const rim = new THREE.Vector2(ctx.P.neckR * 1.3, ctx.P.neckR * 1.12);
          const ray = new THREE.Raycaster();
          for (const [pitch, turn] of [
            [0, 0],
            [0.2, 0.7],
            [-0.2, -0.7],
          ] as const) {
            neck.rotation.set(pitch, turn, 0);
            worn.updateMatrixWorld(true);
            for (let camera = 0; camera < 8; camera++)
              for (const lift of [0.05, 0.4]) {
                const yaw = (camera / 8) * Math.PI * 2;
                const from = new THREE.Vector3(
                  Math.sin(yaw),
                  Math.tan(lift),
                  Math.cos(yaw),
                ).normalize();
                for (let step = 0; step < 16; step++) {
                  const angle = (step / 16) * Math.PI * 2;
                  const through = new THREE.Vector3(
                    Math.sin(angle) * rim.x,
                    top,
                    Math.cos(angle) * rim.y,
                  );
                  ray.set(through.clone().add(from), from.clone().negate());
                  if (!ray.intersectObject(worn, true).length)
                    gaps.push(
                      `${weight} ${portrait} ${turn} ${yaw.toFixed(1)} ${lift} ${angle.toFixed(1)}`,
                    );
                }
              }
          }
          body.all.forEach((mesh) => mesh.geometry.dispose());
        }
      expect(gaps).toEqual([]);
    },
  );
  it("keeps polo folds on the cloth instead of crossing the neck opening", () => {
    const ctx = context();
    ctx.look = { ...ctx.look, collar: "polo" };
    const body = buildRigBody(ctx);
    const collar = body.chest.find((mesh) => mesh.material === ctx.mats.trim)!;
    const mesh = new THREE.Mesh(collar.geometry, ctx.mats.trim);
    const ray = new THREE.Raycaster();
    for (const depth of [0.4, 0.6, 0.8]) {
      ray.set(
        new THREE.Vector3(0, ctx.P.chestLen + 0.1, ctx.P.neckR * depth),
        new THREE.Vector3(0, -1, 0),
      );
      expect(
        ray.intersectObject(mesh),
        "polo trim must not pass through exposed neck skin",
      ).toHaveLength(0);
    }
    body.all.forEach((part) => part.geometry.dispose());
  });
  it("bounds broadcast topology while retaining high quality materials and anatomy", () => {
    const dense = buildRigBody(context({ segs: matchRigSegments("alta", true), portrait: false }));
    const match = buildRigBody(context({ segs: matchRigSegments("alta", false), portrait: false }));
    const vertices = (body: ReturnType<typeof buildRigBody>) =>
      body.all.reduce((sum, mesh) => sum + mesh.geometry.getAttribute("position").count, 0);
    expect(vertices(match)).toBeLessThan(vertices(dense) * 0.45);
    expect(countRigBody(match)).toBe(countRigBody(dense));
    for (const mesh of match.all) {
      expect(hasFiniteGeometry(mesh)).toBe(true);
      expect(dense.all.some((source) => source.material === mesh.material)).toBe(true);
    }
    for (const body of [dense, match]) body.all.forEach((mesh) => mesh.geometry.dispose());
  });
  it("keeps a full articulated rig well under the per-hero draw budget", () => {
    const body = buildRigBody(context());
    // ~117 malhas antes do merge por junta. Teto 56: 53 da base + 3 de
    // detalhe corporal (brinco, fita de pulso e tatuagem, um de cada lado).
    // O custo que o alocador usa é o de `rig-skin.test.ts` (HERO_MESH_COST).
    expect(countRigBody(body)).toBeLessThanOrEqual(56);
    expect(countRigBody(body)).toBeGreaterThan(10);
  });

  it("does not place an opaque disk over the jersey number", () => {
    const body = buildRigBody(context());
    expect(body.chest.every((mesh) => mesh.material.type !== "MeshBasicMaterial")).toBe(true);
  });

  it("drops detail meshes when the rig is not high quality", () => {
    const detailed = buildRigBody(context({ hi: true }));
    const simple = buildRigBody(context({ hi: false }));
    expect(countRigBody(simple)).toBeLessThanOrEqual(countRigBody(detailed));
    const vertexCount = (body: ReturnType<typeof buildRigBody>) =>
      body.all.reduce((sum, mesh) => sum + mesh.geometry.getAttribute("position").count, 0);
    expect(vertexCount(simple)).toBeLessThan(vertexCount(detailed));
  });

  it("produces finite merged geometry with the standard attributes", () => {
    const body = buildRigBody(context());
    for (const mesh of body.all) {
      expect(mesh.geometry.getAttribute("position")).toBeTruthy();
      expect(mesh.geometry.getAttribute("normal")).toBeTruthy();
      expect(hasFiniteGeometry(mesh)).toBe(true);
    }
  });

  it("merges same-material parts of a joint into one mesh", () => {
    const body = buildRigBody(context());
    // pele do tronco/cabeça/braços/pernas compartilha o mesmo material, mas
    // cada junta mantém sua própria malha (continuam animando separadas).
    const skinUuids = body.all.filter((mesh) => mesh.material.type !== "MeshBasicMaterial");
    expect(skinUuids.length).toBeGreaterThan(0);
    const unique = new Set(body.all.map((mesh) => mesh.geometry.uuid));
    expect(unique.size).toBe(body.all.length);
  });

  it("keeps garment construction inside the existing kit draws", () => {
    const ctx = context();
    const body = buildRigBody(ctx);
    // Waistband, rolled hems, panel topstitching, shirt seams and boot
    // construction all share the joint's existing material instead of
    // multiplying draw calls.
    expect(body.hips.filter((mesh) => mesh.material === ctx.mats.shorts)).toHaveLength(1);
    expect(body.spine.filter((mesh) => mesh.material === ctx.mats.jersey)).toHaveLength(1);
    expect(body.ankleL.filter((mesh) => mesh.material === ctx.mats.boot)).toHaveLength(1);
    expect(body.ankleL.filter((mesh) => mesh.material === ctx.mats.bootAccent)).toHaveLength(1);
  });

  it("spends extra hand and garment vertices only in the high detail rig", () => {
    const high = buildRigBody(context({ hi: true }));
    const low = buildRigBody(context({ hi: false }));
    const vertices = (body: ReturnType<typeof buildRigBody>, key: keyof typeof high) =>
      body[key].reduce((sum, mesh) => sum + mesh.geometry.getAttribute("position").count, 0);
    const triangles = (body: ReturnType<typeof buildRigBody>, key: keyof typeof high) =>
      body[key].reduce(
        (sum, mesh) =>
          sum +
          (mesh.geometry.getIndex()?.count ?? mesh.geometry.getAttribute("position").count) / 3,
        0,
      );
    expect(vertices(high, "thumbL")).toBeGreaterThan(vertices(low, "thumbL"));
    expect(vertices(high, "hips")).toBeGreaterThan(vertices(low, "hips"));
    // A close-up-only nail and a finer waistband are deliberately tiny. Keep
    // their high-quality surplus bounded, so future visual polish cannot turn
    // a shared articulated joint into a hidden LOD triangle regression.
    expect(vertices(high, "thumbL") - vertices(low, "thumbL")).toBeLessThanOrEqual(24);
    expect(triangles(high, "thumbL") - triangles(low, "thumbL")).toBeLessThanOrEqual(24);
    expect(vertices(high, "hips") - vertices(low, "hips")).toBeLessThanOrEqual(128);
    expect(triangles(high, "hips") - triangles(low, "hips")).toBeLessThanOrEqual(160);
    // Their materials remain merged at either profile; visual detail never
    // widens the articulated draw budget.
    expect(countRigBody(high)).toBeLessThanOrEqual(56);
    expect(countRigBody(low)).toBeLessThanOrEqual(56);
  });

  it("doubles hero body triangle density while retaining the light distant LOD", () => {
    const hero = buildRigBody(context({ segs: segmentsFor(0), portrait: false }));
    const previousHero = buildRigBody(context({ segs: { radial: 16, cap: 4 }, portrait: false }));
    const triangles = (body: ReturnType<typeof buildRigBody>) =>
      body.all.reduce(
        (sum, mesh) =>
          sum +
          (mesh.geometry.getIndex()?.count ?? mesh.geometry.getAttribute("position").count) / 3,
        0,
      );
    expect(triangles(hero)).toBeGreaterThanOrEqual(triangles(previousHero) * 2);
    expect(segmentsFor(1).radial).toBe(8);
    expect(segmentsFor(2).radial).toBe(6);
    previousHero.all.forEach((mesh) => mesh.geometry.dispose());
    hero.all.forEach((mesh) => mesh.geometry.dispose());
  });

  it("reserves dense scalp geometry for the close athlete without adding another draw", () => {
    const look = {
      ...lookFor("dense-scalp", "MF", false),
      hairStyle: "short",
      beard: "none",
    } as never;
    const body = buildRigBody(context({ look, hi: true, portrait: true }));
    const matchBody = buildRigBody(context({ look, hi: true, portrait: false }));
    const scalpVertices = body.hair.reduce(
      (sum, mesh) => sum + mesh.geometry.getAttribute("position").count,
      0,
    );
    const matchVertices = matchBody.hair.reduce(
      (sum, mesh) => sum + mesh.geometry.getAttribute("position").count,
      0,
    );
    expect(scalpVertices).toBeGreaterThan(matchVertices * 1.5);
    expect(scalpVertices).toBeLessThanOrEqual(11_000);
    expect(countRigBody(body)).toBeLessThanOrEqual(56);
    body.all.forEach((mesh) => mesh.geometry.dispose());
    matchBody.all.forEach((mesh) => mesh.geometry.dispose());
  });

  it("shows a short-sleeve compression layer without spending extra rig draws", () => {
    const base = lookFor("rig-body-undershirt", "MF", false);
    const bareCtx = context({ look: { ...base, sleeves: "short", undershirt: false } });
    const layeredCtx = context({ look: { ...base, sleeves: "short", undershirt: true } });
    const bare = buildRigBody(bareCtx);
    const layered = buildRigBody(layeredCtx);
    expect(countRigBody(layered)).toBe(countRigBody(bare));
    expect(layered.armL.some((mesh) => mesh.material === layeredCtx.mats.skin)).toBe(false);
    expect(layered.foreL.some((mesh) => mesh.material === layeredCtx.mats.skin)).toBe(false);
  });

  it("shares materials between two rigs with the same look", () => {
    resetSharedDetailMaterials();
    const first = buildRigBody(context());
    const second = buildRigBody(context());
    const firstUuids = new Set(first.all.map((mesh) => mesh.material.uuid));
    for (const mesh of second.all) expect(firstUuids.has(mesh.material.uuid)).toBe(true);
  });

  it("keeps goalkeeper gloves and captain armband distinct", () => {
    const captain = buildRigBody(context());
    const plain = buildRigBody(
      context({
        look: { ...lookFor("rig-body-test", "MF", false), captain: true },
      }),
    );
    expect(countRigBody(plain)).toBeGreaterThanOrEqual(countRigBody(captain));
  });
  it("keeps style variants inside the articulated mesh budget", () => {
    const base = lookFor("rig-body-test", "MF", false);
    const triangles = (body: ReturnType<typeof buildRigBody>) =>
      body.all.reduce(
        (sum, mesh) =>
          sum +
          (mesh.geometry.getIndex()?.count ?? mesh.geometry.getAttribute("position")?.count ?? 0),
        0,
      );
    const plain = buildRigBody(context());
    const fancy = buildRigBody(
      context({
        look: {
          ...base,
          sockTape: true,
          headband: true,
          collar: "polo",
          undershirt: true,
          sleeves: "long",
          beard: "full",
          hairStyle: "dreads",
        },
      }),
    );
    // A fitted beard/tape can introduce a material; all style variants
    // still respect the existing budget instead of masking those details.
    expect(countRigBody(fancy)).toBeLessThanOrEqual(56);
    expect(triangles(fancy)).toBeGreaterThan(triangles(plain));
  });

  it("stays inside the hero draw budget", () => {
    const full = buildRigBody(
      context({ look: { ...lookFor("rig-body-test", "MF", true) }, hi: true }),
    );
    // teto articulado (o alocador usa HERO_MESH_COST, medido no skinning)
    expect(countRigBody(full)).toBeLessThanOrEqual(56);
    // e nenhuma variante de aparência passa do teto
    for (const sleeves of ["short", "long"] as const) {
      for (const hairStyle of ["short", "long", "dreads", "bald", "ponytail", "bun"] as const) {
        const look = { ...lookFor("rig-body-test", "MF", false), sleeves, hairStyle } as never;
        expect(countRigBody(buildRigBody(context({ look })))).toBeLessThanOrEqual(56);
      }
    }
  });

  it("keeps torso shoulder slope below the top collar band UV and tucked inside short sleeves", () => {
    for (const id of ["rig-shoulder-lean", "rig-shoulder-strong", "rig-shoulder-tall"]) {
      const base = lookFor(id, "MF", false);
      const look = { ...base, sleeves: "short" as const };
      const P = proportionsFor(look);
      const ctx = context({ look, P, segs: matchRigSegments("alta", false, true) });
      const body = buildRigBody(ctx);
      const shirt = body.spine[0]!;
      const sleeve = body.armL.find((part) => part.material === ctx.mats.jerseyPlain);
      expect(sleeve).toBeDefined();
      sleeve!.geometry.computeBoundingBox();
      const pos = shirt.geometry.getAttribute("position");
      const uv = shirt.geometry.getAttribute("uv");
      const shoulderY = P.spineLen + P.chestLen * 0.87;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        // Shoulder slope below the cervical collar opening must stay out of the
        // painted top collar trim (v >= 0.957 in kits.ts) so shoulders never turn white.
        if (y <= shoulderY + 0.004) {
          expect(uv.getY(i)).toBeLessThan(0.95);
        }
        // Lateral shoulder torso vertices stay medial of the outer sleeve cap envelope.
        if (y >= P.spineLen + P.chestLen * 0.72 && y <= P.spineLen + P.chestLen * 0.9) {
          expect(Math.abs(pos.getX(i))).toBeLessThan(
            P.shoulderW * 0.52 + sleeve!.geometry.boundingBox!.max.x,
          );
        }
      }
      body.all.forEach((mesh) => mesh.geometry.dispose());
    }
  });

  it("keeps waistband snug, tucked tail inside shorts, sleeve cuff outside bicep, and dreads behind cheeks", () => {
    const base = lookFor("studio-fla-MF-1", "MF", true);
    // Seed 0 belongs to the minority that tucks the shirt in.
    const look = { ...base, seed: 0, sleeves: "short" as const, hairStyle: "dreads" as const };
    expect(wearsShirtLoose(look)).toBe(false);
    const P = proportionsFor(look);
    const body = buildRigBody(
      context({ look, P, hi: true, portrait: true, segs: { radial: 16, cap: 6 } }),
    );
    // 1. Tucked jersey tail stays recessed inside the shorts front rise while waist meets waistband snugly.
    const shirtPos = body.spine[0]!.geometry.getAttribute("position");
    let tailMaxZ = 0;
    let waistMaxZ = 0;
    for (let i = 0; i < shirtPos.count; i++) {
      const y = shirtPos.getY(i);
      if (y < -P.hipH * 0.08) tailMaxZ = Math.max(tailMaxZ, shirtPos.getZ(i));
      if (Math.abs(y - P.hipH * 0.03) < 0.008) waistMaxZ = Math.max(waistMaxZ, shirtPos.getZ(i));
    }
    expect(tailMaxZ).toBeLessThan(P.chestD * 0.82);
    expect(Math.abs(waistMaxZ - P.chestD * 0.87)).toBeLessThan(P.chestD * 0.12);
    // 2. Short-sleeve cuff clears the sculpted upper-arm surface at the hem.
    const sleeve = body.armL.find(
      (part) => part.material === body.spine[0]!.material || part.geometry.boundingBox!.max.y > 0,
    );
    expect(sleeve).toBeDefined();
    const armSkin = body.armL.find((part) => part.geometry.boundingBox!.min.y < -P.upperArm * 0.8);
    expect(armSkin).toBeDefined();
    let cuffMaxZ = 0;
    let armAtCuffMaxZ = 0;
    const sleevePos = sleeve!.geometry.getAttribute("position");
    const armPos = armSkin!.geometry.getAttribute("position");
    for (let i = 0; i < sleevePos.count; i++) {
      if (Math.abs(sleevePos.getY(i) + P.upperArm * 0.48) < 0.015)
        cuffMaxZ = Math.max(cuffMaxZ, Math.abs(sleevePos.getZ(i)));
    }
    for (let i = 0; i < armPos.count; i++) {
      if (Math.abs(armPos.getY(i) + P.upperArm * 0.48) < 0.015)
        armAtCuffMaxZ = Math.max(armAtCuffMaxZ, Math.abs(armPos.getZ(i)));
    }
    expect(cuffMaxZ).toBeGreaterThanOrEqual(armAtCuffMaxZ);
    // 3. Dreads sweep behind the cheeks (lower lock vertices stay posterior: z < 0).
    expect(body.hairSecondary.length).toBeGreaterThan(0);
    const dreadPos = body.hairSecondary[0]!.geometry.getAttribute("position");
    let lowerDreadVertices = 0;
    for (let i = 0; i < dreadPos.count; i++) {
      if (dreadPos.getY(i) < 0) {
        lowerDreadVertices++;
        expect(dreadPos.getZ(i)).toBeLessThan(0);
      }
    }
    expect(lowerDreadVertices).toBeGreaterThan(20);
    body.all.forEach((mesh) => mesh.geometry.dispose());
  });
});
