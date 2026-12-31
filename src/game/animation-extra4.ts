// ============================================================================
//  animation-extra4.ts
//  Choreographed clips: several poses in order, with preparation, accent and
//  recovery, instead of one held pose with a sine on top. Celebrations, the
//  reactions of the side that conceded, rests during play and goalkeeper
//  routines. Presentation only: nothing here is read by the simulation.
// ============================================================================

import { emptyPose, type Clip, type ClipCtx, type Pose } from "./animation-core";
import { gaitCadence, gaitPoseAt } from "./gait-kinematics";
import { poseSequence, squat, STANDING } from "./pose-sequence";

const sin = Math.sin;
const TAU = Math.PI * 2;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
/** 0 → 1 → 0 between `from` and `to`, with soft edges. */
const during = (u: number, from: number, to: number, edge = 0.06) =>
  smooth((u - from) / edge) * smooth((to - u) / edge);

/** Seconds a rest gesture lasts; `selectClip` keeps one per ambient bucket. */
export const REST_SECONDS = 3.6;
/** How long a studio preview takes to play one of these clips from start to end. */
export function previewLoopSeconds(clip: string): number {
  if (clip.startsWith("rest")) return REST_SECONDS + 1.4;
  return clip in EXTRA4_CLIPS ? 4.5 : 1.4;
}
const rest = (c: ClipCtx) => clamp01(c.t / REST_SECONDS);

const LEG = { thigh: 0.43, shin: 0.43 };
const CELEBRATION_SPEED = 4.9;

/** The same planted stride as open play under an authored upper body. */
function celebrationRun(c: ClipCtx): Pose {
  const phase = c.t * gaitCadence(CELEBRATION_SPEED) * TAU + c.seed;
  return gaitPoseAt(phase, CELEBRATION_SPEED, LEG).pose;
}

const breathe = (pose: Pose, c: ClipCtx, depth = 0.02) => {
  pose.chest += sin(c.t * 2.1 + c.seed) * depth;
  return pose;
};

/* ------------------------------- celebrations ------------------------------ */

// Crouch, burst upwards with the fist, land soft, answer with a second punch.
const jumpPunch = poseSequence([
  { at: 0, pose: {} },
  {
    at: 0.1,
    pose: {
      ...squat(0.62),
      spine: 0.42,
      headPitch: -0.18,
      armLPitch: 0.75,
      armRPitch: 0.82,
      elbowL: -0.7,
      elbowR: -1.1,
    },
  },
  {
    at: 0.2,
    pose: {
      hipY: 0.42,
      spine: -0.12,
      chest: -0.18,
      headPitch: -0.4,
      armRPitch: -2.95,
      armRRoll: -0.12,
      elbowR: -0.22,
      armLPitch: -0.35,
      elbowL: -1.5,
      legLPitch: -0.95,
      kneeL: -1.55,
      legRPitch: 0.22,
      kneeR: -0.55,
      ankleR: 0.5,
    },
  },
  {
    at: 0.32,
    pose: {
      ...squat(0.5),
      spine: 0.26,
      armRPitch: -1.1,
      elbowR: -1.75,
      armLPitch: -0.6,
      elbowL: -1.6,
      headPitch: -0.1,
    },
  },
  {
    at: 0.46,
    pose: {
      hipYaw: 0.18,
      spine: 0.12,
      chest: -0.12,
      headPitch: -0.24,
      armRPitch: -1.7,
      armRRoll: -0.35,
      elbowR: -1.9,
      armLPitch: 0.42,
      elbowL: -1.35,
      legLPitch: -0.34,
      kneeL: -0.42,
      legRPitch: 0.24,
      kneeR: -0.2,
    },
  },
  {
    at: 0.55,
    pose: {
      ...squat(0.34),
      hipYaw: -0.22,
      spine: 0.34,
      chest: 0.12,
      headPitch: -0.12,
      armRPitch: -0.5,
      armRRoll: -0.28,
      elbowR: -1.6,
      armLPitch: -0.4,
      elbowL: -1.65,
    },
  },
  {
    at: 0.72,
    pose: {
      spine: -0.14,
      chest: -0.16,
      headPitch: -0.42,
      armLPitch: -2.45,
      armRPitch: -2.45,
      armLRoll: 0.75,
      armRRoll: -0.75,
      elbowL: -0.3,
      elbowR: -0.3,
      legLRoll: 0.16,
      legRRoll: -0.16,
    },
  },
  { at: 1, pose: { armLPitch: -0.2, armRPitch: -0.2, headPitch: -0.12 } },
]);

// One foot goes back, the arm opens wide and folds, the trunk bows to the stand.
const bow = poseSequence([
  { at: 0, pose: {} },
  {
    at: 0.16,
    pose: {
      spine: -0.1,
      chest: -0.14,
      headPitch: -0.22,
      armLPitch: -0.7,
      armRPitch: -0.7,
      armLRoll: 1.25,
      armRRoll: -1.25,
      elbowL: -0.2,
      elbowR: -0.2,
    },
  },
  {
    at: 0.36,
    pose: {
      spine: 0.72,
      chest: 0.34,
      headPitch: 0.34,
      armRPitch: -0.9,
      armRRoll: 0.28,
      elbowR: -1.75,
      armLPitch: 0.5,
      armLRoll: 0.95,
      elbowL: -0.18,
      legLPitch: -0.46,
      kneeL: -0.34,
      ankleL: 0.1,
      legRPitch: 0.42,
      kneeR: -0.62,
      ankleR: 0.2,
    },
  },
  {
    at: 0.52,
    pose: {
      spine: 0.8,
      chest: 0.38,
      headPitch: 0.4,
      armRPitch: -0.86,
      armRRoll: 0.28,
      elbowR: -1.8,
      armLPitch: 0.62,
      armLRoll: 1.05,
      elbowL: -0.14,
      legLPitch: -0.5,
      kneeL: -0.36,
      ankleL: 0.12,
      legRPitch: 0.44,
      kneeR: -0.7,
      ankleR: 0.24,
    },
  },
  {
    at: 0.72,
    pose: {
      spine: -0.12,
      chest: -0.18,
      headPitch: -0.34,
      armLPitch: -1.5,
      armRPitch: -1.5,
      armLRoll: 1.35,
      armRRoll: -1.35,
      elbowL: -0.22,
      elbowR: -0.22,
    },
  },
  { at: 1, pose: { headPitch: -0.1 } },
]);

// Looks up, one arm to the sky, then both, and closes with the hands to the chest.
const skyPoint = poseSequence([
  { at: 0, pose: {} },
  { at: 0.14, pose: { headPitch: 0.26, spine: 0.12, armRPitch: -0.6, elbowR: -1.9 } },
  {
    at: 0.3,
    pose: {
      spine: -0.12,
      chest: -0.16,
      headPitch: -0.62,
      armRPitch: -2.98,
      armRRoll: -0.1,
      elbowR: -0.1,
      legLPitch: -0.22,
      kneeL: -0.3,
    },
  },
  {
    at: 0.5,
    pose: {
      spine: -0.16,
      chest: -0.2,
      headPitch: -0.68,
      armRPitch: -3.02,
      armRRoll: -0.16,
      elbowR: -0.08,
      armLPitch: -3.0,
      armLRoll: 0.16,
      elbowL: -0.08,
    },
  },
  {
    at: 0.7,
    pose: {
      spine: 0.16,
      headPitch: 0.2,
      armLPitch: -0.75,
      armRPitch: -0.75,
      armLRoll: -0.12,
      armRRoll: 0.12,
      elbowL: -2.05,
      elbowR: -2.05,
    },
  },
  { at: 1, pose: { headPitch: -0.1 } },
]);

// Cups a hand to the ear, waits for the stand, opens the arms and asks for more.
const crowdEar = poseSequence([
  { at: 0, pose: {} },
  {
    at: 0.18,
    pose: {
      hipYaw: 0.2,
      spine: 0.2,
      headYaw: 0.5,
      headPitch: 0.04,
      armRPitch: -1.42,
      armRRoll: -0.88,
      elbowR: -2.25,
      armLPitch: 0.2,
      armLRoll: 0.42,
      elbowL: -1.2,
      legLPitch: -0.3,
      kneeL: -0.36,
      legRPitch: 0.12,
    },
  },
  {
    at: 0.46,
    pose: {
      hipYaw: 0.26,
      spine: 0.27,
      headYaw: 0.62,
      headPitch: 0.06,
      armRPitch: -1.46,
      armRRoll: -0.92,
      elbowR: -2.3,
      armLPitch: 0.22,
      armLRoll: 0.44,
      elbowL: -1.22,
      legLPitch: -0.36,
      kneeL: -0.46,
      legRPitch: 0.16,
    },
  },
  {
    at: 0.62,
    pose: {
      spine: -0.1,
      chest: -0.16,
      headPitch: -0.3,
      armLPitch: -1.2,
      armRPitch: -1.2,
      armLRoll: 1.3,
      armRRoll: -1.3,
      elbowL: -0.35,
      elbowR: -0.35,
    },
  },
  {
    at: 0.86,
    pose: {
      spine: -0.12,
      chest: -0.14,
      headPitch: -0.34,
      armLPitch: -2.2,
      armRPitch: -2.2,
      armLRoll: 1.1,
      armRRoll: -1.1,
      elbowL: -0.5,
      elbowR: -0.5,
    },
  },
  { at: 1, pose: {} },
]);

// Hand to the brow, body at attention, a crisp release and a small march.
const salute = poseSequence([
  { at: 0, pose: {} },
  {
    at: 0.16,
    pose: {
      spine: -0.04,
      chest: -0.1,
      headPitch: -0.12,
      armRPitch: -1.16,
      armRRoll: -0.98,
      elbowR: -2.36,
      armLPitch: 0.04,
      armLRoll: 0.1,
      elbowL: -0.08,
      legLRoll: 0,
      legRRoll: 0,
      kneeL: 0,
      kneeR: 0,
      legLPitch: 0,
      legRPitch: 0,
    },
  },
  {
    at: 0.48,
    pose: {
      spine: -0.05,
      chest: -0.12,
      headPitch: -0.14,
      armRPitch: -1.18,
      armRRoll: -1.0,
      elbowR: -2.38,
      armLPitch: 0.04,
      armLRoll: 0.1,
      elbowL: -0.08,
      legLRoll: 0,
      legRRoll: 0,
      kneeL: 0,
      kneeR: 0,
      legLPitch: 0,
      legRPitch: 0,
    },
  },
  {
    at: 0.58,
    pose: {
      spine: 0.06,
      headPitch: -0.06,
      armRPitch: -0.95,
      armRRoll: -1.0,
      elbowR: -0.12,
      armLPitch: 0.05,
    },
  },
  { at: 1, pose: { headPitch: -0.12 } },
]);

/* ------------------------- reactions to conceding -------------------------- */

const handsOnKnees = poseSequence([
  { at: 0, pose: {} },
  { at: 0.12, pose: { spine: -0.06, chest: -0.08, headPitch: -0.34 } },
  {
    at: 0.32,
    pose: {
      ...squat(0.42),
      legLRoll: 0.14,
      legRRoll: -0.14,
      spine: 0.62,
      chest: 0.36,
      headPitch: 0.3,
      armLPitch: -0.72,
      armRPitch: -0.72,
      armLRoll: 0.24,
      armRRoll: -0.24,
      elbowL: -0.24,
      elbowR: -0.24,
    },
  },
  {
    at: 0.66,
    pose: {
      ...squat(0.46),
      legLRoll: 0.14,
      legRRoll: -0.14,
      spine: 0.66,
      chest: 0.38,
      headPitch: 0.46,
      armLPitch: -0.76,
      armRPitch: -0.76,
      armLRoll: 0.24,
      armRRoll: -0.24,
      elbowL: -0.26,
      elbowR: -0.26,
    },
  },
  {
    at: 0.84,
    pose: {
      spine: 0.16,
      headPitch: 0.34,
      headYaw: 0.22,
      armLPitch: 0.34,
      armRPitch: 0.34,
      armLRoll: 0.44,
      armRRoll: -0.44,
      elbowL: -1.06,
      elbowR: -1.06,
    },
  },
  { at: 1, pose: { spine: 0.14, headPitch: 0.3 } },
]);

const crouchDown = poseSequence([
  { at: 0, pose: {} },
  { at: 0.12, pose: { spine: 0.22, headPitch: 0.4, armLPitch: 0.1, armRPitch: 0.1 } },
  {
    at: 0.32,
    pose: {
      ...squat(1.05),
      legLRoll: 0.24,
      legRRoll: -0.24,
      spine: 0.55,
      chest: 0.3,
      headPitch: 0.5,
      armLPitch: -0.95,
      armRPitch: -0.95,
      armLRoll: 0.2,
      armRRoll: -0.2,
      elbowL: -0.5,
      elbowR: -0.5,
    },
  },
  {
    at: 0.68,
    pose: {
      ...squat(1.08),
      legLRoll: 0.24,
      legRRoll: -0.24,
      spine: 0.6,
      chest: 0.32,
      headPitch: 0.58,
      armLPitch: -0.98,
      armRPitch: -0.98,
      armLRoll: 0.18,
      armRRoll: -0.18,
      elbowL: -0.52,
      elbowR: -0.52,
    },
  },
  {
    at: 0.86,
    pose: { ...squat(0.4), spine: 0.5, headPitch: 0.2, armLPitch: -0.5, armRPitch: -0.5 },
  },
  { at: 1, pose: { spine: 0.14, headPitch: 0.24 } },
]);

const kickTurf = poseSequence([
  { at: 0, pose: {} },
  { at: 0.16, pose: { spine: 0.16, headPitch: 0.42, headYaw: -0.2 } },
  {
    at: 0.28,
    pose: {
      hipYaw: 0.16,
      spine: 0.18,
      headPitch: 0.5,
      legRPitch: 0.52,
      kneeR: -0.95,
      ankleR: 0.3,
      kneeL: -0.2,
      legLPitch: -0.1,
      armLPitch: -0.5,
      armRPitch: 0.4,
      armLRoll: 0.42,
      armRRoll: -0.3,
    },
  },
  {
    at: 0.36,
    pose: {
      hipYaw: -0.18,
      spine: 0.1,
      headPitch: 0.42,
      legRPitch: -0.62,
      kneeR: -0.14,
      ankleR: 0.42,
      kneeL: -0.24,
      legLPitch: -0.12,
      armLPitch: 0.42,
      armRPitch: -0.5,
      armLRoll: 0.4,
      armRRoll: -0.36,
    },
  },
  {
    at: 0.54,
    pose: {
      spine: 0.1,
      headPitch: 0.3,
      headYaw: 0.3,
      armLPitch: 0.34,
      armRPitch: 0.34,
      armLRoll: 0.44,
      armRRoll: -0.44,
      elbowL: -1.06,
      elbowR: -1.06,
    },
  },
  {
    at: 0.84,
    pose: {
      spine: 0.14,
      headPitch: 0.36,
      headYaw: -0.34,
      armLPitch: 0.34,
      armRPitch: 0.34,
      armLRoll: 0.44,
      armRRoll: -0.44,
      elbowL: -1.06,
      elbowR: -1.06,
    },
  },
  { at: 1, pose: { spine: 0.1, headPitch: 0.2 } },
]);

/* ------------------------------ rests in play ------------------------------ */

// Bends over one leg and pulls the sock up, twice, before straightening.
const sockPull = poseSequence([
  { at: 0, pose: {} },
  {
    at: 0.24,
    pose: {
      hipPitch: 0.62,
      spine: 0.62,
      chest: 0.34,
      headPitch: 0.1,
      legLPitch: -1.35,
      kneeL: -0.85,
      ankleL: -0.1,
      legRPitch: -0.62,
      kneeR: -0.5,
      ankleR: -0.45,
      armLPitch: -1.0,
      armRPitch: -1.0,
      armLRoll: -0.08,
      armRRoll: 0.24,
      elbowL: -0.16,
      elbowR: -0.16,
    },
  },
  {
    at: 0.42,
    pose: {
      hipPitch: 0.58,
      spine: 0.56,
      chest: 0.3,
      headPitch: 0.14,
      legLPitch: -1.35,
      kneeL: -0.9,
      ankleL: -0.1,
      legRPitch: -0.6,
      kneeR: -0.5,
      ankleR: -0.45,
      armLPitch: -0.92,
      armRPitch: -0.92,
      armLRoll: -0.06,
      armRRoll: 0.22,
      elbowL: -0.72,
      elbowR: -0.72,
    },
  },
  {
    at: 0.56,
    pose: {
      hipPitch: 0.62,
      spine: 0.62,
      chest: 0.34,
      headPitch: 0.1,
      legLPitch: -1.35,
      kneeL: -0.85,
      ankleL: -0.1,
      legRPitch: -0.62,
      kneeR: -0.5,
      ankleR: -0.45,
      armLPitch: -1.0,
      armRPitch: -1.0,
      armLRoll: -0.08,
      armRRoll: 0.24,
      elbowL: -0.18,
      elbowR: -0.18,
    },
  },
  {
    at: 0.72,
    pose: {
      hipPitch: 0.5,
      spine: 0.46,
      chest: 0.24,
      legLPitch: -1.1,
      kneeL: -0.8,
      legRPitch: -0.52,
      kneeR: -0.4,
      ankleR: -0.35,
      armLPitch: -0.8,
      armRPitch: -0.8,
      elbowL: -0.8,
      elbowR: -0.8,
    },
  },
  { at: 1, pose: {} },
]);

// Holds a boot behind the back; the free arm keeps the balance.
const quadStretch = poseSequence([
  { at: 0, pose: {} },
  {
    at: 0.2,
    pose: {
      spine: 0.14,
      legRPitch: 0.1,
      kneeR: -1.7,
      ankleR: 0.4,
      kneeL: -0.12,
      armRPitch: 0.55,
      armRRoll: -0.16,
      elbowR: -0.5,
      armLPitch: -0.4,
      armLRoll: 0.85,
      elbowL: -0.4,
    },
  },
  {
    at: 0.38,
    pose: {
      spine: -0.04,
      chest: -0.06,
      legRPitch: 0.24,
      kneeR: -2.25,
      ankleR: 0.5,
      kneeL: -0.08,
      armRPitch: 0.72,
      armRRoll: -0.14,
      elbowR: -0.42,
      armLPitch: -0.3,
      armLRoll: 1.0,
      elbowL: -0.3,
    },
  },
  {
    at: 0.78,
    pose: {
      spine: -0.05,
      chest: -0.06,
      legRPitch: 0.28,
      kneeR: -2.3,
      ankleR: 0.5,
      kneeL: -0.1,
      armRPitch: 0.76,
      armRRoll: -0.14,
      elbowR: -0.4,
      armLPitch: -0.34,
      armLRoll: 0.92,
      elbowL: -0.34,
    },
  },
  { at: 1, pose: {} },
]);

// Tugs the shirt straight, settles the shoulders and shakes the hands loose.
const shirtTug = poseSequence([
  { at: 0, pose: {} },
  {
    at: 0.2,
    pose: {
      spine: 0.12,
      headPitch: 0.3,
      armLPitch: -0.36,
      armRPitch: -0.36,
      armLRoll: 0.1,
      armRRoll: -0.1,
      elbowL: -1.5,
      elbowR: -1.5,
    },
  },
  {
    at: 0.34,
    pose: {
      spine: 0.02,
      chest: -0.06,
      headPitch: 0.12,
      armLPitch: -0.18,
      armRPitch: -0.18,
      armLRoll: 0.12,
      armRRoll: -0.12,
      elbowL: -0.86,
      elbowR: -0.86,
    },
  },
  {
    at: 0.5,
    pose: {
      hipRoll: 0.05,
      spine: -0.04,
      chest: -0.1,
      headPitch: -0.16,
      headYaw: 0.24,
      armLPitch: 0.24,
      armRPitch: 0.24,
      armLRoll: 0.4,
      armRRoll: -0.4,
      elbowL: -0.3,
      elbowR: -0.3,
      kneeL: -0.2,
      legLPitch: -0.12,
    },
  },
  {
    at: 0.68,
    pose: {
      hipRoll: -0.05,
      headPitch: -0.1,
      headYaw: -0.24,
      armLRoll: 0.32,
      armRRoll: -0.32,
      elbowL: -0.5,
      elbowR: -0.5,
      kneeR: -0.2,
      legRPitch: -0.12,
    },
  },
  { at: 1, pose: {} },
]);

// Shows a team-mate the space with an open hand, then waves him into it. The
// hand stays under the shoulder: a raised arm in open play reads as a fault.
const pointAndCall = poseSequence([
  { at: 0, pose: {} },
  {
    at: 0.18,
    pose: {
      hipYaw: -0.14,
      spine: 0.08,
      headYaw: 0.42,
      headPitch: -0.08,
      armLPitch: -0.92,
      armLRoll: 0.62,
      elbowL: -0.12,
      legLPitch: -0.22,
      kneeL: -0.26,
    },
  },
  {
    at: 0.38,
    pose: {
      hipYaw: -0.15,
      spine: 0.1,
      headYaw: 0.46,
      headPitch: -0.08,
      armLPitch: -0.96,
      armLRoll: 0.66,
      elbowL: -0.1,
      legLPitch: -0.24,
      kneeL: -0.3,
    },
  },
  { at: 0.52, pose: { headYaw: 0.24, armLPitch: -0.4, armLRoll: 0.4, elbowL: -1.3 } },
  { at: 0.62, pose: { headYaw: 0.24, armLPitch: -0.7, armLRoll: 0.52, elbowL: -0.5 } },
  { at: 0.72, pose: { headYaw: 0.18, armLPitch: -0.4, armLRoll: 0.4, elbowL: -1.3 } },
  { at: 0.82, pose: { headYaw: 0.1, armLPitch: -0.6, armLRoll: 0.46, elbowL: -0.6 } },
  { at: 1, pose: {} },
]);

export const EXTRA4_CLIPS = {
  /* ---------- celebrations: `u` runs once through the whole goal beat --------- */
  celebrateJumpPunch: (c) => breathe(jumpPunch(c.u), c),
  celebrateBow: (c) => bow(c.u),
  celebrateSkyPoint: (c) => breathe(skyPoint(c.u), c),
  celebrateCrowdEar: (c) => {
    const p = crowdEar(c.u);
    // Asking the stand for noise: both arms pump while they are open.
    const ask = during(c.u, 0.62, 0.95);
    const beat = sin(c.t * 9);
    p.armLPitch += beat * 0.28 * ask;
    p.armRPitch += beat * 0.28 * ask;
    p.kneeL -= (0.5 - beat * 0.5) * 0.16 * ask;
    p.kneeR -= (0.5 - beat * 0.5) * 0.16 * ask;
    return p;
  },
  celebrateSalute: (c) => {
    const p = salute(c.u);
    const march = during(c.u, 0.62, 1, 0.08);
    const step = sin(c.t * 7);
    p.legLPitch -= Math.max(0, step) * 0.95 * march;
    p.kneeL -= Math.max(0, step) * 1.25 * march;
    p.legRPitch -= Math.max(0, -step) * 0.95 * march;
    p.kneeR -= Math.max(0, -step) * 1.25 * march;
    p.armLPitch += step * 0.6 * march;
    p.armRPitch -= step * 0.6 * march;
    return p;
  },
  // Samba: the pelvis draws an eight, the feet cross in front and the arms answer.
  celebrateSamba: (c) => {
    const p = Object.assign(emptyPose(), STANDING);
    const phase = c.t * 7.4 + c.seed;
    const s = sin(phase);
    const s2 = sin(phase * 2);
    const k = during(c.u, 0, 1, 0.1);
    p.hipYaw = s * 0.34 * k;
    p.hipRoll = sin(phase + 0.9) * 0.17 * k;
    p.spine = 0.12 + s2 * 0.05 * k;
    p.chest = -0.08 - s2 * 0.05 * k;
    p.headYaw = -s * 0.22 * k;
    p.headPitch = -0.16;
    const left = Math.max(0, s);
    const right = Math.max(0, -s);
    p.legLPitch = -0.18 - left * 0.52 * k;
    p.legRPitch = -0.18 - right * 0.52 * k;
    p.kneeL = -0.34 - left * 0.62 * k;
    p.kneeR = -0.34 - right * 0.62 * k;
    p.ankleL = -0.12 + left * 0.34 * k;
    p.ankleR = -0.12 + right * 0.34 * k;
    p.legLRoll = 0.07 - left * 0.26 * k;
    p.legRRoll = -0.07 + right * 0.26 * k;
    p.armLPitch = -0.62 + s * 0.42 * k;
    p.armRPitch = -0.62 - s * 0.42 * k;
    p.armLRoll = 0.62 + s2 * 0.1 * k;
    p.armRRoll = -0.62 + s2 * 0.1 * k;
    p.elbowL = -1.35 - s * 0.32 * k;
    p.elbowR = -1.35 + s * 0.32 * k;
    return p;
  },
  // Air guitar: the strumming hand works over a slow lean back and a raised knee.
  celebrateGuitar: (c) => {
    const p = Object.assign(emptyPose(), STANDING);
    const beat = c.t * 10.5;
    const k = during(c.u, 0, 1, 0.12);
    const lean = smooth((c.u - 0.3) / 0.25) * smooth((0.86 - c.u) / 0.12);
    const bounce = Math.abs(sin(beat * 0.5));
    p.hipYaw = 0.22 * k;
    p.spine = 0.18 * k - lean * 0.5;
    p.chest = -lean * 0.22 + sin(beat) * 0.03 * k;
    p.headPitch = -0.1 + sin(beat) * 0.2 * k - lean * 0.24;
    p.armLPitch = -0.95 * k;
    p.armLRoll = 0.18 + 0.62 * k;
    p.elbowL = -0.34 - 0.92 * k;
    p.armRPitch = 0.06 - 0.18 * k;
    p.armRRoll = -0.18 - 0.2 * k;
    p.elbowR = -0.34 - (1.02 + sin(beat) * 0.3) * k;
    p.legLPitch = -0.12 - 0.3 * k - bounce * 0.16 * k;
    p.kneeL = -0.2 - 0.36 * k - bounce * 0.24 * k;
    p.legRPitch = 0.1 * k + 0.04;
    p.kneeR = -0.16 - lean * 0.5 - bounce * 0.12 * k;
    p.legLRoll = 0.14;
    p.legRRoll = -0.16;
    return p;
  },
  // Aeroplane run: arms out like wings, the whole trunk banks from side to side.
  celebrateAirplane: (c) => {
    const p = celebrationRun(c);
    const bank = sin(c.t * 1.9 + c.seed) * 0.34;
    p.spine = 0.2;
    p.chest = -0.1;
    p.headPitch = -0.22;
    p.hipRoll += bank * 0.34;
    p.headYaw = -bank * 0.7;
    p.armLPitch = -0.12 - bank * 0.2;
    p.armRPitch = -0.12 + bank * 0.2;
    p.armLRoll = 1.46 + bank;
    p.armRRoll = -1.46 + bank;
    p.elbowL = -0.06;
    p.elbowR = -0.06;
    return p;
  },
  // Running with one fist pumping and the free arm opening to the stand.
  celebrateRunFist: (c) => {
    const p = celebrationRun(c);
    const pump = 0.5 + 0.5 * sin(c.t * 6.2);
    p.spine = 0.12;
    p.chest = -0.14;
    p.headPitch = -0.3;
    p.headYaw = 0.24;
    p.armRPitch = -1.7 - pump * 0.95;
    p.armRRoll = -0.3;
    p.elbowR = -1.75 + pump * 0.85;
    p.armLPitch = p.armLPitch * 0.5 - 0.3;
    p.armLRoll = 0.86;
    p.elbowL = -0.5;
    return p;
  },
  // Running and pointing at whoever gave the pass, then opening both arms.
  celebrateRunPoint: (c) => {
    const p = celebrationRun(c);
    const open = smooth((c.u - 0.45) / 0.2);
    p.spine = 0.1 - open * 0.12;
    p.chest = -0.12;
    p.headPitch = -0.16 - open * 0.16;
    p.headYaw = 0.34 * (1 - open);
    p.armLPitch = -1.42 - open * 0.75;
    p.armLRoll = 0.42 + open * 0.75;
    p.elbowL = -0.1 - open * 0.16;
    p.armRPitch = p.armRPitch * (1 - open) - 2.1 * open;
    p.armRRoll = -0.2 - open * 0.95;
    p.elbowR = -1.0 + open * 0.75;
    return p;
  },
  // The huddle jumps together: everyone reads the same clock, not a private one.
  celebrateHuddleJump: (c) => {
    const p = Object.assign(emptyPose(), STANDING);
    const beat = c.t * 6.6;
    const up = Math.max(0, sin(beat));
    const load = Math.max(0, -sin(beat));
    Object.assign(p, squat(0.1 + load * 0.3));
    p.hipY = up * 0.17;
    p.ankleL += up * 0.42;
    p.ankleR += up * 0.42;
    p.spine = 0.26 + load * 0.08;
    p.headPitch = 0.02 - up * 0.2;
    p.headYaw = sin(c.t * 1.3 + c.seed) * 0.24;
    p.armLPitch = -1.42;
    p.armRPitch = -1.42;
    p.armLRoll = 0.98;
    p.armRRoll = -0.98;
    p.elbowL = -0.6;
    p.elbowR = -0.6;
    return p;
  },

  /* ---------- the side that conceded ---------- */
  dejectedHandsOnKnees: (c) => {
    const p = breathe(handsOnKnees(c.u), c, 0.03);
    // Shakes the head slowly while bent over.
    p.headYaw += sin(c.t * 3.2 + c.seed) * 0.26 * during(c.u, 0.3, 0.72, 0.1);
    return p;
  },
  dejectedCrouch: (c) => breathe(crouchDown(c.u), c, 0.026),
  dejectedKickTurf: (c) => breathe(kickTurf(c.u), c),

  /* ---------- rests during play: one gesture, then stillness ---------- */
  restSockPull: (c) => breathe(sockPull(rest(c)), c, 0.012),
  restQuadStretch: (c) => {
    const p = quadStretch(rest(c));
    // Balancing on one leg is never perfectly still.
    const hold = during(rest(c), 0.2, 0.9, 0.12);
    p.hipRoll += sin(c.t * 3.1 + c.seed) * 0.022 * hold;
    p.armLRoll += sin(c.t * 2.7 + c.seed) * 0.09 * hold;
    return p;
  },
  restShirtTug: (c) => {
    const p = breathe(shirtTug(rest(c)), c);
    const loose = during(rest(c), 0.46, 0.8, 0.08);
    p.elbowL += sin(c.t * 17) * 0.12 * loose;
    p.elbowR -= sin(c.t * 17) * 0.12 * loose;
    return p;
  },
  restPointAndCall: (c) => breathe(pointAndCall(rest(c)), c),
  // Three light tuck jumps to stay warm. "jump" lets the feet leave the turf.
  restJumpWarm: (c) => {
    const p = Object.assign(emptyPose(), STANDING);
    const u = rest(c);
    const on = during(u, 0.02, 0.72, 0.08);
    const beat = (u * 6.2 * TAU) / 2;
    const up = Math.max(0, sin(beat)) * on;
    const load = Math.max(0, -sin(beat)) * on;
    Object.assign(p, squat(0.05 + load * 0.36));
    p.legLPitch -= up * 0.42;
    p.legRPitch -= up * 0.42;
    p.kneeL -= up * 0.8;
    p.kneeR -= up * 0.8;
    p.hipY = up * 0.24;
    p.spine = 0.06 + load * 0.2;
    p.armLPitch = 0.06 + load * 0.4 - up * 0.55;
    p.armRPitch = 0.06 + load * 0.4 - up * 0.55;
    p.elbowL = -0.36 - on * 0.7;
    p.elbowR = -0.36 - on * 0.7;
    return p;
  },

  /* ---------- goalkeeper routines ---------- */
  // Bounces on the toes and claps the gloves before setting again.
  gkClapReady: (c) => {
    const p = Object.assign(emptyPose(), STANDING);
    const t = c.t % 4.2;
    const clap = during(t, 0.2, 1.7, 0.3);
    const close = clap * (0.5 + 0.5 * sin(t * 13));
    const hop = Math.abs(sin(c.t * 4.4));
    Object.assign(p, squat(0.3 + (1 - hop) * 0.08));
    p.legLRoll = 0.17;
    p.legRRoll = -0.17;
    p.ankleL += hop * 0.16;
    p.ankleR += hop * 0.16;
    p.spine = 0.3;
    p.headPitch = -0.22;
    p.armLPitch = -0.62 - clap * 0.34;
    p.armRPitch = -0.62 - clap * 0.34;
    p.armLRoll = 0.42 - clap * 0.3 - close * 0.36;
    p.armRRoll = -0.42 + clap * 0.3 + close * 0.36;
    p.elbowL = -0.95;
    p.elbowR = -0.95;
    return p;
  },
  // Lines the defence up: one arm, then the other, then the hands cup the shout.
  gkCommandLine: (c) => {
    const p = Object.assign(emptyPose(), STANDING);
    const t = (c.t % 5.4) / 5.4;
    const left = during(t, 0.04, 0.34, 0.08);
    const right = during(t, 0.34, 0.62, 0.08);
    const shout = during(t, 0.66, 0.92, 0.07);
    Object.assign(p, squat(0.16));
    p.spine = 0.14 + shout * 0.12;
    p.headYaw = left * 0.6 - right * 0.6;
    p.headPitch = -0.1 - shout * 0.12;
    p.armLPitch = -0.2 - left * 1.2 - shout * 1.55;
    p.armLRoll = 0.3 + left * 0.75 - shout * 0.3;
    p.elbowL = -0.7 + left * 0.58 - shout * 1.35;
    p.armRPitch = -0.2 - right * 1.2 - shout * 1.55;
    p.armRRoll = -0.3 - right * 0.75 + shout * 0.3;
    p.elbowR = -0.7 + right * 0.58 - shout * 1.35;
    p.hipYaw = (left - right) * 0.18;
    return p;
  },
} satisfies Record<string, Clip>;
