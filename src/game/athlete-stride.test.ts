import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { locomotionSupport } from "@/components/game/players/player-athletic-mechanics";
import { emptyPose, type Pose } from "./animation-core";
import { AthletePoseBlender } from "./athlete-pose-blender";
import { plantStride, strideLegs, strideShare } from "./athlete-stride";
import { gaitPoseAt, locomotionWeight } from "./gait-kinematics";
import { lookFor, proportionsFor } from "./player-model";
import { visualMotionFor, type VisualMotion } from "./visual-motion";

const P = proportionsFor(lookFor("stride", "MF"));
const FAR = { x: 0, z: 400 };
const SWAY = 0.03;

/** World place of the ball of a foot, with the same bones as the drawn rig. */
function ballOfFoot(pose: Pose, motion: VisualMotion, left: boolean) {
  const joint = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
    new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
      .setPosition(new THREE.Vector3(x, y, z));
  const [pitch, roll, knee, ankle] = left
    ? [pose.legLPitch, pose.legLRoll, pose.kneeL, pose.ankleL]
    : [pose.legRPitch, pose.legRRoll, pose.kneeR, pose.ankleR];
  return new THREE.Vector3(0, -P.footH * 0.64, P.footLen * 0.29).applyMatrix4(
    new THREE.Matrix4()
      .makeRotationFromEuler(new THREE.Euler(motion.leanX, motion.yaw, motion.leanZ, "YXZ"))
      .setPosition(new THREE.Vector3(motion.x, 0, motion.z))
      .multiply(joint(SWAY, P.hipY + pose.hipY, 0, pose.hipPitch, pose.hipYaw, pose.hipRoll + SWAY))
      .multiply(joint((left ? 0.36 : -0.36) * P.hipW, -P.hipH * 0.4, 0, pitch, 0, roll))
      .multiply(joint(0, -P.thigh, 0, -knee))
      .multiply(joint(0, -P.shin, 0, ankle)),
  );
}

/** Runs a straight line at 60 frames a second with packets every sixth frame,
 * whose frame moves the body less than the others and whose velocity is not the
 * one drawn, as when an athlete slows down. Returns the worst slide and the
 * worst height change of a planted foot, in metres. */
function run(speed: number, fixed: boolean) {
  const owner = {};
  const player = { id: "a", x: 0, z: 0, vx: 0, vz: speed * 1.25, stamina: 90 };
  const gait = emptyPose();
  let slide = 0;
  let bob = 0;
  let start: [THREE.Vector3 | null, THREE.Vector3 | null] = [null, null];
  for (let frame = 0; frame < 300; frame++) {
    const time = frame / 60;
    if (frame) player.z += (speed / 60) * (frame % 6 ? 1.12 : 0.4);
    const motion = visualMotionFor(owner, player, FAR, 3, P.thigh + P.shin, time, false, fixed);
    const legs = fixed
      ? strideShare(motion.speed, null, "walk")
      : locomotionWeight(motion.speed, null, "walk");
    const pose = emptyPose();
    gaitPoseAt(motion.phase, motion.speed, P, gait, {
      forward: motion.forward,
      lateral: motion.lateral,
      stamina: player.stamina,
      style: 3,
      turnRate: 0,
      hasBall: false,
    });
    strideLegs(pose, gait, legs);
    pose.hipPitch = 0.05;
    pose.hipYaw = Math.sin(motion.phase) * 0.12;
    const support = locomotionSupport(motion.phase, motion.speed, legs);
    if (fixed) plantStride(pose, P, motion, legs, support, SWAY, SWAY);
    if (frame < 90) continue;
    start = start.map((from, side) => {
      if (!support || (side ? support.right : support.left) < 0.5) return null;
      const now = ballOfFoot(pose, motion, side === 0);
      if (!from) return now;
      slide = Math.max(slide, Math.hypot(now.x - from.x, now.z - from.z));
      bob = Math.max(bob, Math.abs(now.y - from.y));
      return from;
    }) as typeof start;
  }
  return { slide, bob };
}

describe("athlete stride", () => {
  it.each([1.2, 2.5, 4.5, 7])("keeps a planted foot on its spot at %s m/s", (speed) => {
    const now = run(speed, true);
    expect(now.slide).toBeLessThan(0.035);
    expect(now.bob).toBeLessThan(0.035);
    // The Worker clock with half a stride on top of the clip slid the same foot.
    expect(run(speed, false).slide).toBeGreaterThan(0.06);
  });

  it("stands still when the body stops, whatever velocity the packet repeats", () => {
    const owner = {};
    const player = { id: "a", x: 0, z: 0, vx: 0, vz: 5, stamina: 90 };
    const at = (time: number) =>
      visualMotionFor(owner, player, FAR, 3, P.thigh + P.shin, time, false, true);
    for (let i = 0; i < 60; i++) {
      player.z += 5 / 60;
      at(i / 60);
    }
    for (let i = 60; i < 120; i++) at(i / 60);
    const { phase, speed } = at(2);
    expect(speed).toBeLessThan(0.05);
    for (let i = 121; i < 180; i++) at(i / 60);
    expect(at(3).phase).toBeCloseTo(phase, 3);
  });

  it("drops the spots of turf when the body is moved by a replay or a restart", () => {
    const owner = {};
    const player = { id: "a", x: 0, z: 0, vx: 0, vz: 3, stamina: 90 };
    const legs = (time: number) => {
      const motion = visualMotionFor(owner, player, FAR, 3, P.thigh + P.shin, time, false, true);
      const pose = gaitPoseAt(motion.phase, 3, P, emptyPose(), {
        forward: 3,
        lateral: 0,
        stamina: 90,
        turnRate: 0,
        hasBall: false,
      }).pose;
      const free = { ...pose };
      const support = locomotionSupport(motion.phase, 3, 1);
      plantStride(pose, P, motion, 1, support, 0, 0);
      plantStride(free, P, { ...motion, step: 0 }, 1, support, 0, 0);
      return Math.abs(pose.legLPitch - free.legLPitch) + Math.abs(pose.legRPitch - free.legRPitch);
    };
    for (let i = 0; i < 40; i++) {
      player.z += 0.02;
      legs(i / 60);
    }
    player.z += 0.2;
    expect(legs(40 / 60)).toBeGreaterThan(0.05);
    player.x += 12;
    expect(legs(41 / 60)).toBe(0);
  });

  it("leaves the legs to the clip in actions and off the feet", () => {
    expect(strideShare(3, null, "gkShuffle")).toBe(1);
    expect(strideShare(0.5, null, "walk")).toBe(1);
    expect(strideShare(0.2, null, "walk")).toBe(0);
    expect(strideShare(3, "decelerate", "decelerate")).toBe(1);
    expect(strideShare(3, "shotPower", "kickHard")).toBe(0);
    expect(strideShare(3, null, "gkDiveLeft")).toBe(0);
    expect(strideShare(3, null, "limp")).toBe(0);
  });

  it("does not hold a striding leg back when only the clip's name changes", () => {
    const blender = new AthletePoseBlender();
    const target = emptyPose();
    target.kneeL = -0.2;
    target.chest = 0.1;
    const input = { action: null, progress: 0, body: 0.5, legs: 1 };
    blender.sample(target, 1 / 60, { ...input, clip: "walk" });
    target.kneeL = -0.6;
    target.chest = 0.4;
    const shown = blender.sample(target, 1 / 60, { ...input, clip: "jog" });
    expect(shown.kneeL).toBeCloseTo(-0.6, 9);
    expect(shown.chest).toBeCloseTo(0.1, 9);
  });
});
