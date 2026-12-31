import { emptyPose, JOINTS, type JointName, type Pose } from "./animation-core";

export interface PoseKey {
  /** Position of the key in the clip, 0..1. */
  at: number;
  pose: Partial<Pose>;
}

/**
 * Overlapping action: a body starts a movement at the hips and the trunk, and
 * the limb follows from the shoulder out to the hand. Reading every joint at
 * the same instant is what makes keyframed athletes look like puppets.
 */
const LAG: Partial<Record<JointName, number>> = {
  spine: 0.006,
  chest: 0.012,
  headPitch: 0.022,
  headYaw: 0.018,
  armLPitch: 0.016,
  armRPitch: 0.016,
  armLRoll: 0.02,
  armRRoll: 0.02,
  elbowL: 0.034,
  elbowR: 0.034,
};

const ease = (u: number) => u * u * u * (u * (u * 6 - 15) + 10);

/** Upright, relaxed athlete that every sequence starts from and returns to. */
export const STANDING: Readonly<Partial<Pose>> = {
  spine: 0.05,
  chest: 0.03,
  headPitch: -0.02,
  armLPitch: 0.06,
  armRPitch: 0.06,
  armLRoll: 0.18,
  armRRoll: -0.18,
  elbowL: -0.34,
  elbowR: -0.34,
  legLPitch: -0.03,
  legRPitch: -0.03,
  legLRoll: 0.05,
  legRRoll: -0.05,
  kneeL: -0.06,
  kneeR: -0.06,
  ankleL: -0.03,
  ankleR: -0.03,
};

/** An ankle only folds so far; a deeper squat rises onto the ball of the foot. */
const ANKLE_FOLD = 0.88;

/** Bends both legs over planted feet: thigh forward, knee twice as much, sole flat. */
export function squat(angle: number, left = angle, right = angle): Partial<Pose> {
  return {
    legLPitch: -left,
    kneeL: -left * 2,
    ankleL: -Math.min(left, ANKLE_FOLD),
    legRPitch: -right,
    kneeR: -right * 2,
    ankleR: -Math.min(right, ANKLE_FOLD),
  };
}

/** Compiles keys into a sampler. Joints a key leaves out use the standing pose. */
export function poseSequence(keys: readonly PoseKey[]): (u: number, out?: Pose) => Pose {
  const times = keys.map((key) => key.at);
  const tracks = JOINTS.map((joint) => ({
    joint,
    lag: LAG[joint] ?? 0,
    values: keys.map((key) => key.pose[joint] ?? STANDING[joint] ?? 0),
  }));
  const last = times.length - 1;
  return (u, out = emptyPose()) => {
    const time = Number.isFinite(u) ? Math.max(0, Math.min(1, u)) : 0;
    for (const { joint, lag, values } of tracks) {
      // The delay fades at the end, so the last key is still reached at 1.
      const at = time - lag * Math.min(1, (1 - time) * 12);
      let index = 0;
      while (index < last - 1 && at >= times[index + 1]!) index++;
      const from = times[index]!;
      const span = times[index + 1]! - from;
      const k = span > 0 ? Math.max(0, Math.min(1, (at - from) / span)) : 1;
      out[joint] = values[index]! + (values[index + 1]! - values[index]!) * ease(k);
    }
    return out;
  };
}
