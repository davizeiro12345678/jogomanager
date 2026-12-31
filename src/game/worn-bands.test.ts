import { expect, it } from "vitest";
import * as THREE from "three";
import { buildRigSkin, rigRestMatrix } from "./rig-skin";
import { lookFor, lookWithPhysique, proportionsFor } from "./player-model";
import { playerMaterials } from "./player-materials";
import { armbandMaterial, tapeMaterial } from "./rig-materials";
import { kitFor } from "./kits";

const SOCK_TOP = { low: 0.46, mid: 0.26, high: 0.14 } as const;

it.each([
  ["short", "low", 48, 155],
  ["short", "mid", 76, 183],
  ["short", "high", 120, 210],
  ["long", "mid", 76, 183],
] as const)(
  "wears armband, wrist tape and sock tape over the cloth all the way round (%s sleeve, %s sock, %i kg, %i cm)",
  (sleeves, sockHeight, weight, height) => {
    const base = lookWithPhysique(lookFor("captain", "MF", true), { height, weight });
    const look = {
      ...base,
      captain: true,
      sleeves,
      sockHeight,
      sockTape: true,
      wristTape: "left" as const,
    };
    const p = proportionsFor(look);
    for (const radial of [8, 14, 24]) {
      const hi = radial === 24;
      const mats = playerMaterials(look, kitFor("fla", "#cc1e32", "#161b21"), null, "alta");
      const skin = buildRigSkin(
        {
          P: p,
          look,
          mats,
          hi,
          portrait: hi,
          segs: { radial, cap: 6 },
          handR: p.handR,
          handMat: mats.skin,
          jerseyInk: "#fff",
        },
        [0, 0, 0],
      );
      const probe = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      const meshes = skin.groups.map((group) => ({
        material: group.material,
        owner: group.geometry.getAttribute("skinIndex"),
        mesh: new THREE.Mesh(group.geometry, probe),
      }));
      const ray = new THREE.Raycaster();
      // A hanging arm rests beside the torso and thigh: judge each limb alone.
      const arm = /^(arm|fore).*L$/;
      const leg = /^(leg|knee|ankle).*L$/;
      for (const [name, material, joint, limbBones, centerY, half, reach] of [
        ["armband", armbandMaterial(hi), "armL", arm, -p.upperArm * 0.38, 0.015, p.armR * 1.9],
        ["wrist tape", tapeMaterial(hi), "foreL", arm, -p.foreArm * 0.89, 0.011, p.armR * 1.2],
        [
          "sock tape",
          tapeMaterial(hi),
          "kneeL",
          leg,
          -p.shin * (SOCK_TOP[sockHeight] + 0.06),
          0.005,
          p.legR * 1.3,
        ],
      ] as const) {
        const limb = rigRestMatrix(skin, joint);
        let covered = 0;
        for (let step = 0; step < 32; step++) {
          const angle = (step / 32) * Math.PI * 2;
          for (const row of [-half, 0, half]) {
            const outward = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
            const start = outward
              .clone()
              .multiplyScalar(reach)
              .setY(centerY + row)
              .applyMatrix4(limb);
            ray.set(start, outward.clone().negate().transformDirection(limb));
            const nearest = meshes
              .flatMap((entry) =>
                ray
                  .intersectObject(entry.mesh)
                  .filter(({ face }) =>
                    limbBones.test(skin.skeleton.bones[entry.owner.getX(face!.a)]!.name),
                  )
                  .map(({ distance }) => ({ worn: entry.material === material, distance })),
              )
              .sort((a, b) => a.distance - b.distance)[0];
            if (nearest?.worn) covered += 1;
          }
        }
        expect(covered / 96, `${name}, radial ${radial}`).toBe(1);
      }
      probe.dispose();
    }
  },
);
