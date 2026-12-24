import { describe, expect, it } from "vitest";
import * as THREE from "three";

import { emptyPose } from "./animation-core";
import { shoulderPose } from "./athlete-posture";
import {
  bodyContactFor,
  footballSupportFor,
  refineFootballAction,
  runningLeanShare,
} from "./football-action";
import { clampPoseAnatomy, solveGroundContact } from "./ground-contact";
import { lookFor, proportionsFor } from "./player-model";
import { playerMaterials } from "./player-materials";
import { spineRollForAction } from "./rig-correctives";
import { buildRigSkin } from "./rig-skin";

const KIT = {
  base: "#0a8f3c",
  shorts: "#101418",
  socks: "#0a8f3c",
  detail: "#f5f5f2",
  pattern: "solid",
} as never;

/** Lowest skinned vertex of the whole athlete and of the torso, in metres
 * above the turf, posed exactly as the match rig poses the held slide. A
 * full-speed slide still carries the steepest running lean. */
function slideClearance(id: string, position: string, foot: "left" | "right", runningLean = 0.18) {
  const look = lookFor(id, position);
  const P = proportionsFor(look);
  const mats = playerMaterials(look, KIT, null, "media");
  const skin = buildRigSkin(
    {
      P,
      look,
      segs: { radial: 8, cap: 2 },
      hi: false,
      mats,
      jerseyInk: "#ffffff",
      handR: P.handR,
      handMat: mats.skin,
    },
    [0, 0, 0],
  );
  try {
    const pose = clampPoseAnatomy(refineFootballAction(emptyPose(), "slide", 0.5, P, foot));
    const support = footballSupportFor("slide", 0.5, P.hipW, foot);
    const leanX = runningLean * runningLeanShare("slide", 0.5);
    const ground = solveGroundContact({
      P,
      pose,
      hipShiftX: support.shiftX,
      leanX,
      leanZ: 0,
      airborne: 0,
      previousRootY: 0,
      dt: 1,
      bodyContact: support.bodyContact,
    });
    const bone = skin.boneOf;
    const left = shoulderPose(pose.armLPitch, pose.armLRoll);
    const right = shoulderPose(pose.armRPitch, pose.armRRoll);
    bone.hips.position.set(support.shiftX, P.hipY + pose.hipY, 0);
    bone.hips.rotation.set(pose.hipPitch, pose.hipYaw, pose.hipRoll);
    bone.spine.rotation.set(
      pose.spine,
      -pose.hipYaw * 0.45,
      spineRollForAction(pose.hipRoll, "slide"),
    );
    bone.chest.rotation.set(pose.chest + P.posture, -pose.hipYaw * 0.6, 0);
    bone.clavL.rotation.set(left.clavPitch, 0, left.clavRoll);
    bone.clavR.rotation.set(right.clavPitch, 0, right.clavRoll);
    bone.armL.rotation.set(left.armPitch, left.armYaw, left.armRoll);
    bone.armR.rotation.set(right.armPitch, right.armYaw, right.armRoll);
    bone.foreL.rotation.x = pose.elbowL;
    bone.foreR.rotation.x = pose.elbowR;
    bone.legL.rotation.set(pose.legLPitch, 0, pose.legLRoll);
    bone.legR.rotation.set(pose.legRPitch, 0, pose.legRRoll);
    bone.kneeL.rotation.x = -pose.kneeL;
    bone.kneeR.rotation.x = -pose.kneeR;
    bone.ankleL.rotation.x = pose.ankleL + ground.ankleLFix;
    bone.ankleR.rotation.x = pose.ankleR + ground.ankleRFix;
    const host = new THREE.Object3D();
    host.position.y = ground.rootY;
    host.rotation.x = leanX;
    host.add(skin.root);
    host.updateMatrixWorld(true);
    const world = skin.bones.map((item, index) =>
      new THREE.Matrix4().multiplyMatrices(item.matrixWorld, skin.skeleton.boneInverses[index]!),
    );
    const torsoBones = new Set([bone.hips, bone.spine]);
    const source = new THREE.Vector3();
    const moved = new THREE.Vector3();
    let lowest = Infinity;
    let torso = Infinity;
    for (const { geometry } of skin.groups) {
      const position = geometry.getAttribute("position");
      const index = geometry.getAttribute("skinIndex");
      const weight = geometry.getAttribute("skinWeight");
      for (let vertex = 0; vertex < position.count; vertex++) {
        let y = 0;
        let owner = 0;
        let ownerWeight = -1;
        for (let slot = 0; slot < 4; slot++) {
          const amount = weight.getComponent(vertex, slot);
          if (amount <= 0) continue;
          const joint = index.getComponent(vertex, slot);
          source.fromBufferAttribute(position, vertex).applyMatrix4(skin.bindMatrix);
          y += moved.copy(source).applyMatrix4(world[joint]!).y * amount;
          if (amount > ownerWeight) {
            ownerWeight = amount;
            owner = joint;
          }
        }
        lowest = Math.min(lowest, y);
        if (torsoBones.has(skin.bones[owner]!)) torso = Math.min(torso, y);
      }
    }
    return { lowest, torso };
  } finally {
    skin.dispose();
  }
}

describe("slide tackle body contact", () => {
  it.each([
    ["fla-7", "MF"],
    ["pal-3", "DF"],
    ["zz9", "DF"],
    ["q4", "MF"],
  ])("rests the seat of %s on the turf without sinking the limbs", (id, position) => {
    for (const foot of ["left", "right"] as const) {
      const { lowest, torso } = slideClearance(id, position, foot);
      // The boot alone used to carry the slide with the seat 11-14 cm in the air.
      expect(torso).toBeLessThan(0.05);
      // The turf blades are taller than this; a deeper limb would be cut off.
      expect(lowest).toBeGreaterThan(-0.015);
    }
  });
  it("keeps the running lean for every standing action and restores it on the way up", () => {
    for (const action of [null, "pass", "shotPower", "tackle", "header"] as const)
      expect(runningLeanShare(action, 0.5)).toBe(1);
    expect(runningLeanShare("slide", 0)).toBe(1);
    expect(runningLeanShare("slide", 0.5)).toBe(0);
    expect(runningLeanShare("slide", 1)).toBe(1);
    expect(runningLeanShare("diveLeft", 0.3)).toBe(1);
    expect(runningLeanShare("diveLeft", 0.78)).toBeLessThan(0.05);
    expect(bodyContactFor("slide", Number.NaN)).toBe(0);
  });
});
