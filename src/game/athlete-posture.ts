import type { Pose } from "./animation-core";
import type { PlayerAction } from "./animation";
import { ballGazePitch } from "./facial-animation";
import type { Proportions } from "./player-model";

const clamp = (n: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : lo));

/** Scapula/clavicle motion is local to the upper chest, preserving the arm's
 * resting length while allowing overhead actions without a low torso pivot. */
export function shoulderPose(pitch: number, roll: number) {
  const safePitch = clamp(pitch, -3.1, 3.1);
  const safeRoll = clamp(roll, -2.7, 2.7);
  const raised = clamp((Math.max(Math.abs(safePitch), Math.abs(safeRoll)) - 0.7) / 1.7, 0, 1);
  const clavPitch = safePitch * (0.07 + raised * 0.17);
  const clavRoll =
    Math.sign(safeRoll) * (Math.abs(safeRoll) * (0.12 + raised * 0.14) + raised * 0.14);
  return {
    clavPitch,
    clavRoll,
    armPitch: safePitch - clavPitch,
    armRoll: safeRoll - clavRoll,
    armYaw: -Math.sin(safePitch) * safeRoll * 0.08,
  };
}

/** The match settles a controlled high ball at the player's feet on the same
 * tick as the aerial touch. Playing the rest of the header there left a player
 * jumping with both arms out over a ball already under the boot, so the
 * remaining half second is shown as the cushioned touch it became. */
export function presentedAction(
  action: PlayerAction | null,
  holder: boolean,
  ballHeight: number,
): PlayerAction | null {
  // The fouled player keeps the ball for the restart. Waving at the referee
  // with it under the sole is the raised-arms glitch, not a complaint.
  if (holder && action === "protest") return null;
  return holder && ballHeight < 0.6 && (action === "header" || action === "headClear")
    ? "trap"
    : action;
}

/** Apply to the final blended pose. A wave or restart can otherwise bleed
 * through a change of possession, even when the new clip is correct. */
export function settleControlArms(
  pose: Pose,
  speed: number,
  holder: boolean,
  action: PlayerAction | null,
) {
  if (
    action !== "trap" &&
    (!holder ||
      (action !== null &&
        action !== "turn" &&
        action !== "cut" &&
        action !== "feint" &&
        action !== "decelerate" &&
        action !== "intercept" &&
        action !== "stepover" &&
        action !== "elastico"))
  )
    return;
  const run = clamp(speed / 7, 0, 1);
  const forward = -0.42 - run * 0.32;
  const back = 0.49 + run * 0.35;
  const spread = (action === "trap" ? 0.54 : 0.38) + run * 0.12;
  pose.armLPitch = clamp(pose.armLPitch, forward, back);
  pose.armRPitch = clamp(pose.armRPitch, forward, back);
  pose.armLRoll = clamp(pose.armLRoll, 0.105, spread);
  pose.armRRoll = clamp(pose.armRRoll, -spread, -0.105);
  // Forearms rotate relative to the humerus. Constrain the sum as well
  // so a bent elbow on a forward swing cannot bring the wrist to the face.
  pose.elbowL = clamp(pose.elbowL, Math.max(-1.34, -1.56 - pose.armLPitch), -0.14);
  pose.elbowR = clamp(pose.elbowR, Math.max(-1.34, -1.56 - pose.armRPitch), -0.14);
}

/** Head and upper trunk follow the ball. Detailed and instanced athletes share
 * this layer: without it a distant head stared ahead and then snapped by up to
 * 39 degrees on the frame the camera promoted that player to the full rig.
 * `dx`/`dz` point from the athlete to the ball in world space. */
export function applyBallAttention(
  pose: Pose,
  P: Pick<Proportions, "hipY" | "hipH" | "spineLen" | "chestLen" | "neckLen" | "headR">,
  dx: number,
  dz: number,
  ballHeight: number,
  facingYaw: number,
) {
  const turn = Math.atan2(dx, dz) - facingYaw;
  const gaze = clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -0.9, 0.9);
  const eyeHeight =
    P.hipY + P.hipH * 0.5 + P.spineLen + P.chestLen + P.neckLen + P.headR * 0.96 + pose.hipY;
  const gazePitch = ballGazePitch(Math.hypot(dx, dz), ballHeight, eyeHeight);
  pose.headYaw += gaze * 0.75;
  pose.chest += Math.min(0.12, gaze * gaze * 0.1);
  pose.headPitch += gazePitch;
  return { gaze, gazePitch };
}

export interface AthletePostureInput {
  time: number;
  phase: number;
  speed: number;
  seed: number;
  stamina: number;
  accelerationLean: number;
  turnRate: number;
  hasAction: boolean;
  defending: boolean;
}

/** Small balance responses are driven by the actual stride, acceleration and
 * fatigue. No extra independent arm oscillator fights the planted foot. */
export function refineAthletePosture(pose: Pose, input: AthletePostureInput): Pose {
  const effort = clamp(input.speed / 8, 0, 1);
  const fatigue = 1 - clamp(input.stamina / 100, 0, 1);
  const breath = Math.sin(input.time * (1.4 + fatigue * 2.4 + effort * 1.2) + input.seed);
  const actionFree = input.hasAction ? 0 : 1;
  const acceleration = clamp(input.accelerationLean, -0.1, 0.12) * actionFree;
  pose.spine += acceleration * 0.72 + fatigue * 0.075 + breath * (0.003 + fatigue * 0.023);
  pose.chest -= acceleration * 0.32;
  pose.chest += breath * (0.002 + fatigue * 0.012);
  pose.headPitch += fatigue * 0.06 - acceleration * 0.28;
  const turn = clamp(input.turnRate, -4, 4) * effort * actionFree;
  pose.hipYaw += turn * 0.012;
  // The gaze and upper trunk lead a turn; the pelvis and support catch up.
  pose.headYaw += turn * 0.04;
  // `chest` is sagittal pitch: a signed turn must not bend the trunk backward
  // on left curves and forward on right curves.
  pose.chest += Math.abs(turn) * 0.008;
  pose.armLRoll += Math.max(0, -turn) * 0.025;
  pose.armRRoll -= Math.max(0, turn) * 0.025;
  // Upper arms lag the hip cycle; retain authored actions and quiet idle arms.
  const secondary = Math.sin(input.phase - 0.32) * effort * 0.035 * actionFree;
  pose.armLPitch += secondary;
  pose.armRPitch -= secondary;
  if (input.speed < 0.5 && actionFree) {
    const relaxed = (1 - input.speed / 0.5) * actionFree;
    // Natural humeral abduction and relaxed elbows leave air at the waist,
    // instead of a rigid mannequin silhouette with wrists pressed to shorts.
    pose.armLRoll += relaxed * 0.072;
    pose.armRRoll -= relaxed * 0.072;
    pose.elbowL -= relaxed * (0.155 + breath * 0.014);
    pose.elbowR -= relaxed * (0.155 - breath * 0.014);
    pose.armLPitch -= relaxed * 0.032;
    pose.armRPitch -= relaxed * 0.032;
    const shift = Math.sin(input.time * 0.62 + input.seed * 0.17) * (1 - input.speed / 0.5);
    pose.hipRoll += shift * 0.026;
    pose.kneeL -= Math.max(0, shift) * 0.045;
    pose.kneeR -= Math.max(0, -shift) * 0.045;
  }
  if (input.defending && input.speed < 3.2 && actionFree) {
    const readiness = clamp((3.2 - input.speed) / 3.2, 0, 1) * 0.045;
    pose.spine += readiness;
    pose.armLRoll += readiness * 1.5;
    pose.armRRoll -= readiness * 1.5;
  }
  if (fatigue > 0.6 && input.speed < 0.6 && actionFree) {
    const exhausted = (fatigue - 0.6) / 0.4;
    pose.spine += exhausted * 0.2;
    pose.headPitch += exhausted * 0.08;
    pose.armLPitch -= exhausted * 0.28;
    pose.armRPitch -= exhausted * 0.28;
  }
  return pose;
}
