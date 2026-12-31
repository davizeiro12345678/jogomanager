import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { kitFor } from "./kits";
import { LOOSE_HEM } from "./loose-shirt";
import { playerMaterials } from "./player-materials";
import { lookFor, proportionsFor } from "./player-model";
import { wearsShirtLoose } from "./rig-body";
import { buildRigSkin } from "./rig-skin";

const looks = ["loose-a", "loose-b", "loose-c", "loose-d", "loose-e"]
  .map((id, i) => lookFor(id, (["DF", "MF", "FW", "GK"] as const)[i % 4]!))
  .filter(wearsShirtLoose);

function posed(rig: ReturnType<typeof buildRigSkin>, material: THREE.Material) {
  const group = rig.groups.find((g) => g.material === material && g.lod === "core")!;
  const mesh = new THREE.SkinnedMesh(group.geometry, group.material);
  mesh.bind(rig.skeleton, rig.bindMatrix);
  rig.root.updateMatrixWorld(true);
  rig.skeleton.update();
  const source = group.geometry.getAttribute("position");
  const position = new Float32Array(source.count * 3);
  const vertex = new THREE.Vector3();
  for (let i = 0; i < source.count; i++)
    mesh.applyBoneTransform(i, vertex.fromBufferAttribute(source, i)).toArray(position, i * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setIndex(group.geometry.index);
  return {
    source,
    position,
    solid: new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })),
  };
}

describe("loose match shirt", () => {
  it("covers the waistband of most athletes and always keeps a tucked minority", () => {
    const loose = Array.from({ length: 700 }, (_, seed) => wearsShirtLoose({ seed: seed * 977 }));
    const share = loose.filter(Boolean).length / loose.length;
    expect(share).toBeGreaterThan(0.75);
    expect(share).toBeLessThan(0.95);
    expect(looks.length).toBeGreaterThan(2);
  });

  it.each([
    ["standing", 0, 0],
    ["kick", -0.95, 0.35],
    ["sprint", 0.6, -1.1],
    ["wide", -0.3, 0.3],
  ])("hangs outside the shorts while %s", (pose, left, right) => {
    for (const look of looks) {
      const P = proportionsFor(look);
      const mats = playerMaterials(look, kitFor("fla", "#cc1e32", "#161b21"), null, "alta");
      const rig = buildRigSkin(
        {
          P,
          look,
          mats,
          hi: true,
          portrait: false,
          segs: { radial: 20, cap: 6 },
          handR: P.handR,
          handMat: mats.skin,
          jerseyInk: "#fff",
        },
        [0, 0, 0],
      );
      rig.boneOf.legL.rotation.x = left;
      rig.boneOf.legR.rotation.x = right;
      if (pose === "wide") rig.boneOf.legL.rotation.z = 0.35;
      const shirt = posed(rig, mats.jersey);
      const shorts = posed(rig, mats.shorts);
      const waist = P.hipY + P.hipH * 0.5;
      const ray = new THREE.Raycaster();
      let tested = 0;
      let lowest = Infinity;
      for (let i = 0; i < shirt.source.count; i++) {
        lowest = Math.min(lowest, shirt.source.getY(i));
        // The last centimetre turns under on purpose.
        if (shirt.source.getY(i) > waist - P.hipH * 0.2) continue;
        if (shirt.source.getY(i) < waist - P.hipH * (LOOSE_HEM - 0.2)) continue;
        const [x, y, z] = shirt.position.subarray(i * 3, i * 3 + 3) as unknown as number[];
        const reach = Math.hypot(x!, z!);
        ray.set(
          new THREE.Vector3(x! * 3, y, z! * 3),
          new THREE.Vector3(-x! / reach, 0, -z! / reach),
        );
        const hit = ray.intersectObject(shorts.solid)[0];
        if (!hit) continue;
        tested++;
        const cloth = Math.hypot(hit.point.x, hit.point.z);
        if (cloth > reach + 0.002)
          throw new Error(
            `${pose}: shorts pierce the shirt by ${((cloth - reach) * 1000).toFixed(1)} mm`,
          );
      }
      expect(tested).toBeGreaterThan(20);
      expect(lowest).toBeLessThan(waist - P.hipH * 0.45);
      rig.dispose();
    }
  });
});
