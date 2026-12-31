import { emptyPose, JOINTS, type Pose } from "./animation-core";
import { LEG_JOINTS } from "./athlete-stride";
import { footballContactAt } from "./motion-metadata";

export interface PoseBlendInput {
  clip: string;
  action: string | null;
  progress: number;
  instant?: boolean;
  /** Standing still between two rests: nothing hurries the body along. */
  resting?: boolean;
  /** Shares of the whole body and of the legs that already follow the stride. */
  body?: number;
  legs?: number;
}
const smooth = (u: number) => {
  const t = Math.max(0, Math.min(1, u));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** Transitions start from the last displayed pose, including interrupted
 * actions. Once settled, feet follow the stride without another low-pass lag.
 * Fixed action contact markers retain the authored pose even at low FPS. */
export class AthletePoseBlender {
  readonly pose = emptyPose();
  private readonly from = emptyPose();
  private ready = false;
  private clip = "";
  private progress = 0;
  private elapsed = 1;
  private duration = 0.2;
  private body = 0;
  private legs = 0;
  private legElapsed = 1;
  private legDuration = 0.2;

  sample(target: Pose, dt: number, input: PoseBlendInput): Pose {
    if (!this.ready || input.instant) {
      for (const joint of JOINTS)
        this.pose[joint] = Number.isFinite(target[joint]) ? target[joint] : 0;
      this.ready = true;
      this.clip = input.clip;
      this.progress = Number.isFinite(input.progress) ? input.progress : 0;
      this.elapsed = this.legElapsed = 1;
      this.body = input.body ?? 0;
      this.legs = input.legs ?? 0;
      return this.pose;
    }
    const changed =
      input.clip !== this.clip || (input.action && input.progress < this.progress - 0.3);
    const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.5, dt)) : 0;
    // The stride already replaces what the clips would show. Restarting for a
    // new clip name froze a running leg for a fifth of a second.
    const trunk = changed && !(this.body >= 1 && (input.body ?? 0) >= 1);
    const legs = changed && !(this.legs >= 1 && (input.legs ?? 0) >= 1);
    const duration = input.action ? 0.14 : input.resting ? 0.5 : 0.22;
    // What is left over from the shown pose fades out on top of the new motion,
    // which keeps running underneath instead of waiting for the old pose.
    for (const joint of JOINTS)
      if (LEG_JOINTS.has(joint) ? legs : trunk)
        this.from[joint] = Number.isFinite(target[joint]) ? this.pose[joint] - target[joint] : 0;
    if (trunk) {
      this.elapsed = 0;
      this.duration = duration;
    } else this.elapsed += step;
    if (legs) {
      this.legElapsed = 0;
      this.legDuration = duration;
    } else this.legElapsed += step;
    this.clip = input.clip;
    this.body = input.body ?? 0;
    this.legs = input.legs ?? 0;
    if (Number.isFinite(input.progress)) this.progress = input.progress;
    if (input.action && Math.abs(input.progress - footballContactAt(input.action)) < 0.075) {
      this.elapsed = this.duration;
      this.legElapsed = this.legDuration;
    }
    const weight = smooth(this.elapsed / this.duration);
    const legWeight = smooth(this.legElapsed / this.legDuration);
    for (const joint of JOINTS) {
      const w = LEG_JOINTS.has(joint) ? legWeight : weight;
      if (w === 0 || !Number.isFinite(target[joint])) continue;
      this.pose[joint] = target[joint] + this.from[joint] * (1 - w);
    }
    return this.pose;
  }
}
