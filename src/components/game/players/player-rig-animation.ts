import {
  selectClip,
  type ClipCtx,
  type ClipName,
  type PlayerAction,
  type SelectCtx,
} from "@/game/animation";
import { GOAL_PRESENTATION_SECONDS } from "@/game/goal-choreography";
import { GAIT_SPEED } from "./player-rig-contract";

export interface PlayerRigAnimationInput {
  currentClip: ClipName;
  currentTime: number;
  deltaSeconds: number;
  previewClip?: ClipName | undefined;
  previewAt?: number | undefined;
  goalProgress?: number | undefined;
  selection: SelectCtx;
}

export interface PlayerRigAnimationFrame {
  clip: ClipName;
  clipTime: number;
  progress: number;
  context: ClipCtx;
}

/** Continuous stillness needed before a detailed athlete counts as stopped. */
export const RIG_STOP_SECONDS = 0.25;

/** Stillness clock with hysteresis, so a slow drift does not flicker clips. A
 * rig that has just replaced the instanced body (`previous === null`) adopts
 * that body's own rule; starting from zero showed another stance for 0.25 s. */
export function idleSecondsAfter(previous: number | null, speed: number, dt: number): number {
  if (previous === null) return speed < 0.35 ? RIG_STOP_SECONDS + Math.max(dt, 0.001) : 0;
  if (speed < 0.45) return previous + dt;
  return speed > 0.9 ? 0 : previous;
}

export function resolvePlayerRigAnimationFrame({
  currentClip,
  currentTime,
  deltaSeconds,
  previewClip,
  previewAt,
  goalProgress,
  selection,
}: PlayerRigAnimationInput): PlayerRigAnimationFrame {
  const clip = previewClip ?? selectClip(selection);
  const baseTime = clip === currentClip ? currentTime : 0;
  const nominal = GAIT_SPEED[clip];
  const cadence = nominal ? Math.max(0.55, Math.min(1.7, selection.speed / nominal)) : 1;
  const clipTime = baseTime + deltaSeconds * cadence;
  const progress =
    previewAt ??
    goalProgress ??
    (selection.action && selection.actionDur && selection.actionDur > 0
      ? 1 - Math.max(0, selection.actionT ?? 0) / selection.actionDur
      : (clipTime % 1.4) / 1.4);
  const context: ClipCtx = {
    t:
      previewAt !== undefined
        ? previewAt * (selection.actionDur || 1.4)
        : goalProgress !== undefined
          ? goalProgress * GOAL_PRESENTATION_SECONDS
          : clipTime,
    u: progress,
    speed: selection.speed,
    stride: Math.min(1, selection.speed / 7),
    seed: selection.seed,
  };

  return { clip, clipTime, progress, context };
}
