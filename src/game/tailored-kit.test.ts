import { expect, it } from "vitest";
import * as THREE from "three";
import { anatomicalLimb, clothSurface, shoulderSleeve, wrappedBand } from "./rig-geometry";
import { lookFor, lookWithPhysique, proportionsFor } from "./player-model";
import { playerMaterials } from "./player-materials";
import { clothAlbedo } from "./player-morphology";
import type { Kit } from "./kits";
import { buildRigBody } from "./rig-body";

/** Reach of a surface from the axis of the arm, from the outside in. */
function reachOf(geometry: THREE.BufferGeometry) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const ray = new THREE.Raycaster();
  return (y: number, angle: number) => {
    ray.set(new THREE.Vector3(0, y, 0), new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)));
    return ray.intersectObject(mesh).at(-1)?.distance ?? 0;
  };
}

it.each([
  [48, 155],
  [76, 183],
  [120, 210],
])("hangs the short sleeve from the shoulder and clear of the arm (%i kg, %i cm)", (kg, cm) => {
  const p = proportionsFor(
    lookWithPhysique(lookFor("sleeve-fit", "MF"), { weight: kg, height: cm }),
  );
  for (const side of [1, -1] as const)
    for (const radial of [20, 40]) {
      const cloth = clothSurface(shoulderSleeve(p.upperArm, p.armR, radial, side), 0.001);
      const sleeve = reachOf(cloth);
      const arm = reachOf(
        anatomicalLimb("upperArm", p.upperArm, p.armR, radial, false, undefined, side),
      );
      // The balloon: wider at the cuff than over the deltoid, seen from the front.
      const outside = (side * Math.PI) / 2;
      expect(sleeve(-p.upperArm * 0.48, outside)).toBeLessThan(
        sleeve(-p.upperArm * 0.2, outside) * 1.06,
      );
      const cuff = reachOf(wrappedBand(cloth, -p.upperArm * 0.5 + 0.0093, 0.018, 0.0016, radial));
      for (let step = 0; step < 48; step++) {
        const angle = (step / 48) * Math.PI * 2;
        for (const u of [0.44, 0.47, 0.49])
          expect(
            sleeve(-p.upperArm * u, angle) - arm(-p.upperArm * u, angle),
            `${u} ${angle.toFixed(2)}`,
          ).toBeGreaterThan(0.002);
        // The ribbed cuff lies on the sleeve all the way round, folds included.
        for (const height of [0.003, 0.009, 0.015]) {
          const y = -p.upperArm * 0.5 + height;
          expect(cuff(y, angle) - sleeve(y, angle)).toBeGreaterThan(0);
        }
      }
    }
});

it("gives shorts and socks the second colour of the kit, and other cloth none", () => {
  const kit: Kit = {
    base: "#cc2028",
    detail: "#101418",
    pattern: "hoops",
    shorts: "#ffffff",
    socks: "#cc2028",
  };
  const trimOf = (of: Kit, slot: "jersey" | "jerseyPlain" | "trim" | "shorts" | "socks") => {
    const material = playerMaterials(lookFor("trims", "MF"), of, null, "alta")[slot];
    const shader = { uniforms: {}, vertexShader: "", fragmentShader: "" };
    material.onBeforeCompile(shader as never, {} as never);
    return (shader.uniforms as { uClothTrim: { value: THREE.Color } }).uClothTrim.value;
  };
  const dyed = (color: string) => new THREE.Color(clothAlbedo(color));
  expect(trimOf(kit, "shorts").equals(dyed(kit.base))).toBe(true);
  expect(trimOf(kit, "socks").equals(dyed(kit.detail))).toBe(true);
  // Red shorts under a red shirt take the other colour, or the stripe would vanish.
  expect(trimOf({ ...kit, shorts: "#cc2028" }, "shorts").equals(dyed(kit.detail))).toBe(true);
  // The trousers of a costume are cut from the same cloth and stay plain.
  expect(trimOf({ ...kit, plainShorts: true }, "shorts").r).toBeLessThan(0);
  for (const plain of ["jersey", "jerseyPlain", "trim"] as const)
    expect(trimOf(kit, plain).r).toBeLessThan(0);
});

it("never squeezes the print into the column where the atlas wraps", () => {
  const look = { ...lookFor("wrap", "MF"), sleeves: "short" as const };
  const P = proportionsFor(look);
  const kit: Kit = {
    base: "#cc2028",
    detail: "#101418",
    pattern: "hoops",
    shorts: "#ffffff",
    socks: "#cc2028",
  };
  const mats = playerMaterials(look, kit, null, "alta");
  const body = buildRigBody({
    P,
    look,
    mats,
    hi: true,
    portrait: false,
    segs: { radial: 20, cap: 6 },
    handR: P.handR,
    handMat: mats.skin,
    jerseyInk: "#fff",
  });
  const shirt = body.spine.find((mesh) => mesh.material === mats.jersey)!.geometry;
  const uv = shirt.getAttribute("uv");
  const position = shirt.getAttribute("position");
  const index = shirt.index!;
  let widest = 0;
  for (let face = 0; face < index.count; face += 3) {
    const corners = [0, 1, 2].map((corner) => index.getX(face + corner));
    // Hidden inside: the ring at the waist and the disc that closes the tucked tail.
    if (corners.some((i) => Math.abs(position.getY(i)) < P.hipH * 0.06)) continue;
    if (corners.every((i) => Math.abs(position.getY(i) + P.hipH * 0.12) < 1e-6)) continue;
    const across = corners.map((i) => uv.getX(i));
    widest = Math.max(widest, Math.max(...across) - Math.min(...across));
  }
  expect(widest).toBeLessThan(0.2);
  body.all.forEach((mesh) => mesh.geometry.dispose());
});
