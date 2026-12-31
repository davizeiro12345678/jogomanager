import { JOINTS, type Pose } from "./animation-core";

export interface DistantPoseHistory {
  valid: boolean;
  playerId: string;
  rootX: number;
  rootZ: number;
  simTime: number;
  wasHidden: boolean;
}

export interface DistantPoseSample {
  playerId: string;
  rootX: number;
  rootZ: number;
  simTime: number;
}

const TELEPORT_THRESHOLD_METERS = 4.0;
const SEEK_BACKWARD_SECONDS = 0.25;
const SEEK_FORWARD_SECONDS = 1.5;

/**
 * Returns true when interpolating from the previous distant pose sample would
 * smear across a teleport, substitution, replay seek, or hidden-to-visible return.
 */
export function shouldResetDistantPose(prev: DistantPoseHistory, next: DistantPoseSample): boolean {
  if (!prev.valid || prev.wasHidden) return true;
  if (prev.playerId !== next.playerId) return true;
  const dist = Math.hypot(next.rootX - prev.rootX, next.rootZ - prev.rootZ);
  if (!Number.isFinite(dist) || dist > TELEPORT_THRESHOLD_METERS) return true;
  if (
    !Number.isFinite(next.simTime) ||
    next.simTime < prev.simTime - SEEK_BACKWARD_SECONDS ||
    next.simTime - prev.simTime > SEEK_FORWARD_SECONDS
  ) {
    return true;
  }
  return false;
}

/** Zero-allocation linear interpolation between two joint poses into `out`. */
export function lerpPoseInto(from: Pose, to: Pose, alpha: number, out: Pose): Pose {
  const t = alpha <= 0 ? 0 : alpha >= 1 ? 1 : alpha;
  for (let i = 0; i < JOINTS.length; i += 1) {
    const joint = JOINTS[i]!;
    const a = from[joint];
    const b = to[joint];
    out[joint] = a + (b - a) * t;
  }
  return out;
}

/** Shortest-arc yaw interpolation across +-pi. */
export function lerpAngleShortest(from: number, to: number, alpha: number): number {
  const t = alpha <= 0 ? 0 : alpha >= 1 ? 1 : alpha;
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * t;
}
