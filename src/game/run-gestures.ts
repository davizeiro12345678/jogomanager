import type { Pose } from "./animation-core";

/**
 * What an outfield player does with the upper body while running without the
 * ball: asks for it, points at a space, checks over the shoulder, signals a
 * marker. Above walking pace the stride replaces the whole authored clip, so
 * these belong on top of it; as clips they were never seen.
 */
export type RunGestureKind = "call" | "point" | "scan" | "mark";

export interface RunGesture {
  kind: RunGestureKind;
  /** 1 uses the left arm (or looks left first), -1 the right one. */
  side: 1 | -1;
  /** Eased presence, 0..1. */
  weight: number;
  /** Seconds since the gesture began. */
  age: number;
}

export interface RunGestureInput {
  seed: number;
  time: number;
  speed: number;
  ballDistance: number;
  attacking: boolean;
  /** False during actions, on the ball, for keepers, previews and goal beats. */
  eligible: boolean;
}

interface GestureState extends RunGesture {
  time: number;
  slot: number;
  duration: number;
  level: number;
  active: boolean;
}

/** One chance to gesture per slot, so a team never waves in unison. */
const SLOT_SECONDS = 6;
const CHANCE = 0.34;
const caches = new WeakMap<object, Map<string, GestureState>>();

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const mix = (from: number, to: number, k: number) => from + (to - from) * k;

function hash(seed: number, slot: number): number {
  let h = Math.imul((seed | 0) ^ Math.imul(slot | 0, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function kindFor(roll: number, input: RunGestureInput): RunGestureKind {
  if (input.attacking) {
    if (input.ballDistance < 9 || input.ballDistance > 38) return "scan";
    return roll < 0.45 ? "call" : roll < 0.75 ? "point" : "scan";
  }
  return input.ballDistance < 34 && roll < 0.5 ? "mark" : "scan";
}

/**
 * Presentation only. The state is shared by the detailed and the instanced
 * athlete, like the stride clock, so changing level of detail keeps the arm
 * where it was. A gesture that stops being valid fades instead of vanishing.
 */
export function runGestureFor(
  owner: object,
  id: string,
  input: RunGestureInput,
): RunGesture | null {
  let players = caches.get(owner);
  if (!players) {
    players = new Map();
    caches.set(owner, players);
  }
  if (!Number.isFinite(input.time)) return null;
  let state = players.get(id);
  // A slot per athlete that starts at its own moment, not on a global tick.
  const slot = Math.floor(input.time / SLOT_SECONDS + (Math.abs(input.seed) % 89) / 89);
  if (!state || input.time < state.time) {
    state = {
      kind: "scan",
      side: 1,
      weight: 0,
      age: 0,
      time: input.time,
      slot,
      duration: 0,
      level: 0,
      active: false,
    };
    players.set(id, state);
    return null;
  }
  const dt = Math.min(0.1, input.time - state.time);
  state.time = input.time;
  const eligible = input.eligible && input.speed > 1.4 && input.speed < 7.8;
  if (!state.active && state.level <= 0 && slot !== state.slot) {
    state.slot = slot;
    const h = hash(input.seed, slot);
    if (eligible && (h % 1000) / 1000 < CHANCE) {
      state.active = true;
      state.age = 0;
      state.kind = kindFor(((h >>> 10) % 1000) / 1000, input);
      state.side = (h >>> 21) & 1 ? 1 : -1;
      state.duration = state.kind === "scan" ? 1.25 : 1.45 + ((h >>> 22) % 100) / 200;
    }
  }
  if (!state.active && state.level <= 0) return null;
  state.age += dt;
  const wanted = state.active && eligible && state.age < state.duration;
  if (!wanted) state.active = false;
  state.level = clamp01(state.level + dt * (wanted ? 4.6 : -(eligible ? 3.4 : 7)));
  state.weight = smooth(state.level);
  return state.weight > 0 ? state : null;
}

/** Blends the gesture over the finished stride; legs and pelvis stay untouched. */
export function applyRunGesture(pose: Pose, gesture: RunGesture | null): void {
  if (!gesture || !(gesture.weight > 0)) return;
  const { kind, side, weight, age } = gesture;
  if (kind === "scan") {
    // Over one shoulder, then a shorter look over the other.
    const second = smooth((age - 0.62) / 0.22);
    const yaw = side * mix(1.08, -0.72, second);
    pose.headYaw = mix(pose.headYaw, yaw, weight);
    pose.headPitch = mix(pose.headPitch, -0.04, weight * 0.8);
    pose.hipYaw += side * mix(0.09, -0.05, second) * weight;
    return;
  }
  // Hands stay under the shoulder line, like every automatic movement in open
  // play: an arm above the head there has always read as a broken animation.
  const beat = Math.sin(age * 10.5);
  let pitch: number;
  let roll: number;
  let elbow: number;
  if (kind === "call") {
    // Open hand out to the side, the forearm asking for the pass to feet.
    pitch = -0.72 + beat * 0.05;
    roll = 0.62;
    elbow = -0.5 - beat * 0.32;
  } else if (kind === "point") {
    // Two short jabs forward: the ball should go into that space.
    pitch = -1.08 - Math.max(0, beat) * 0.1;
    roll = 0.16;
    elbow = -0.1 - Math.max(0, -beat) * 0.34;
  } else {
    pitch = -0.72;
    roll = 1.02 + beat * 0.05;
    elbow = -0.12;
  }
  if (side > 0) {
    pose.armLPitch = mix(pose.armLPitch, pitch, weight);
    pose.armLRoll = mix(pose.armLRoll, roll, weight);
    pose.elbowL = mix(pose.elbowL, elbow, weight);
  } else {
    pose.armRPitch = mix(pose.armRPitch, pitch, weight);
    pose.armRRoll = mix(pose.armRRoll, -roll, weight);
    pose.elbowR = mix(pose.elbowR, elbow, weight);
  }
  if (kind === "mark") pose.headYaw = mix(pose.headYaw, side * 0.62, weight * 0.6);
}
