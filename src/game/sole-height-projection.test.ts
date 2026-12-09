import { expect, it } from "vitest";
import * as THREE from "three";
import { emptyPose } from "./animation-core";
import { SOLE_CONTACT_PROFILE } from "./boot-profile";
import type { GroundContactInput } from "./ground-contact";
import { soleHeightFor } from "./ground-contact";
import { projectSoleBasis } from "./sole-height-projection";

it("matches a real XYZ/YXZ FK chain for both boots, joints and landing attitudes", () => {
  let seed = 73451;
  const random = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  for (let caseIndex = 0; caseIndex < 96; caseIndex++) {
    const pose = emptyPose();
    for (const key of [
      "hipPitch",
      "hipYaw",
      "hipRoll",
      "hipY",
      "legLPitch",
      "legRPitch",
      "legLRoll",
      "legRRoll",
      "kneeL",
      "kneeR",
      "ankleL",
      "ankleR",
    ] as const)
      pose[key] = (random() - 0.5) * 1.1;
    pose.kneeL = -Math.abs(pose.kneeL);
    pose.kneeR = -Math.abs(pose.kneeR);
    const input: GroundContactInput = {
      P: {
        hipY: 0.75 + random() * 0.2,
        hipH: 0.18,
        hipW: 0.26,
        thigh: 0.41 + random() * 0.13,
        shin: 0.39 + random() * 0.13,
        footH: 0.07 + random() * 0.02,
        footLen: 0.23 + random() * 0.06,
      },
      pose,
      hipShiftX: (random() - 0.5) * 0.13,
      hipRollOffset: (random() - 0.5) * 0.14,
      leanX: (random() - 0.5) * 0.55,
      leanZ: (random() - 0.5) * 0.55,
      airborne: 0,
      dt: 1 / 60,
      previousRootY: 0,
    };

    for (const left of [true, false]) {
      const delta = (random() - 0.5) * 0.5;
      const root = new THREE.Group();
      root.rotation.set(input.leanX, 0, input.leanZ, "YXZ");
      const pelvis = new THREE.Group();
      pelvis.position.set(input.hipShiftX, input.P.hipY + pose.hipY, 0);
      pelvis.rotation.set(pose.hipPitch, pose.hipYaw, pose.hipRoll + (input.hipRollOffset ?? 0));
      root.add(pelvis);
      const upperLeg = new THREE.Group();
      upperLeg.position.set(
        (left ? 1 : -1) * (input.P.hipW ?? 0.255) * 0.36,
        -input.P.hipH * 0.4,
        0,
      );
      upperLeg.rotation.set(
        left ? pose.legLPitch : pose.legRPitch,
        0,
        left ? pose.legLRoll : pose.legRRoll,
      );
      pelvis.add(upperLeg);
      const knee = new THREE.Group();
      knee.position.y = -input.P.thigh;
      knee.rotation.x = -(left ? pose.kneeL : pose.kneeR);
      upperLeg.add(knee);
      const ankle = new THREE.Group();
      ankle.position.y = -input.P.shin;
      ankle.rotation.x = (left ? pose.ankleL : pose.ankleR) + delta;
      knee.add(ankle);
      root.updateMatrixWorld(true);

      const h = (x: number, y: number, z: number) =>
        new THREE.Vector3(x, y, z).applyMatrix4(ankle.matrixWorld).y;
      const origin = h(0, 0, 0);
      const expected = {
        origin,
        axisX: h(1, 0, 0) - origin,
        axisY: h(0, 1, 0) - origin,
        axisZ: h(0, 0, 1) - origin,
      };
      const basis = projectSoleBasis(input, left, delta);
      for (const key of ["origin", "axisX", "axisY", "axisZ"] as const)
        expect(basis[key], `case ${caseIndex} ${left} ${key}`).toBeCloseTo(expected[key], 9);
      const footH = input.P.footH ?? 0.07;
      const footLen = input.P.footLen ?? 0.26;
      const depthSq = (expected.axisY * footH * 0.045) ** 2;
      const center = origin - expected.axisY * footH * 0.64;
      let lowest = Infinity;
      for (const section of SOLE_CONTACT_PROFILE) {
        const y = center + expected.axisZ * section.z * footLen;
        const radius = Math.sqrt((expected.axisX * footH * section.width) ** 2 + depthSq);
        lowest = Math.min(lowest, y - radius);
      }
      expect(soleHeightFor(input, left, delta).y).toBeCloseTo(lowest, 9);
    }
  }
});
