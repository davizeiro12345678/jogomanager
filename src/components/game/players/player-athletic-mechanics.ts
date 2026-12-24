import type { Pose } from "@/game/animation";
import type { VisualMotion } from "@/game/visual-motion";

const unit = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => {
  const t = unit(v);
  return t * t * (3 - 2 * t);
};

/**
 * Changing direction is not a running cycle rotated sideways. Preserve the
 * tracked ankle targets, and articulate the upper body over a wider base so
 * a defending athlete can shuffle facing the ball instead of crossing feet.
 * These corrections are presentation-only and never override authored kicks.
 */
export function refineAthleticMechanics(
  pose: Pose,
  motion: Pick<
    VisualMotion,
    "speed" | "phase" | "forward" | "lateral" | "turnRate" | "accelerationLean"
  >,
  gaitWeight: number,
  defending: boolean,
) {
  const moving = smooth(motion.speed / 2) * gaitWeight;
  if (!(moving > 0)) return;
  const relativeSide = motion.lateral / Math.max(0.1, motion.speed);
  const side = smooth((Math.abs(relativeSide) - 0.25) / 0.65) * moving;
  const reverse = smooth((-motion.forward / Math.max(0.1, motion.speed) - 0.15) / 0.7) * moving;
  const braking = smooth((-motion.accelerationLean - 0.012) / 0.058) * moving;
  const pushing = smooth((motion.accelerationLean - 0.014) / 0.08) * moving;
  const turn = Math.max(-1, Math.min(1, motion.turnRate / 3.5)) * moving;

  // A lateral shuffle and backpedal load the hips without the exaggerated
  // sagittal arm pump of a sprint. Non-crossing leg abduction is repeated
  // symmetrically so either foot can lead; it does not change clock/cadence.
  pose.legLRoll += 0.11 * side + 0.04 * reverse;
  pose.legRRoll -= 0.11 * side + 0.04 * reverse;
  pose.hipY -= 0.035 * side + 0.03 * reverse + 0.034 * braking;
  // Moving the pelvis down alone is cancelled by ground contact. Bend hips
  // and knees together, preserving the compensating ankle angle, so the
  // whole crouch actually reads after the turf constraint resolves.
  const flex = 0.27 * side + 0.2 * reverse + 0.25 * braking;
  pose.legLPitch -= flex * 0.45;
  pose.legRPitch -= flex * 0.45;
  pose.kneeL -= flex;
  pose.kneeR -= flex;
  pose.ankleL -= flex * 0.55;
  pose.ankleR -= flex * 0.55;
  pose.hipPitch -= 0.145 * braking;
  pose.spine +=
    0.175 * pushing + (defending ? 0.105 : 0.05) * (side + reverse) + Math.abs(turn) * 0.03;
  pose.hipRoll -= turn * 0.068 * smooth(motion.speed / 3.5);
  // Upper body resists the cut while the pelvis loads the outside edge.
  // Preserve tracked ankles and cadence: ground contact remains authoritative.
  pose.chest -= 0.065 * pushing + turn * braking * 0.03;
  pose.headPitch -= 0.052 * pushing;

  const swing = Math.sin(motion.phase + 0.24) * moving * (1 - side);
  pose.hipYaw += 0.032 * swing + 0.055 * turn;
  pose.headYaw -= 0.027 * swing;
  pose.headPitch += braking * 0.036 - 0.011 * Math.sin(2 * motion.phase) * moving;
  pose.armLPitch -= 0.06 * swing;
  pose.armRPitch += 0.06 * swing;
  const lateralBalance = side * (defending ? 0.25 : 0.17);
  const reachL = Math.max(0, -turn) * 0.095;
  const reachR = Math.max(0, turn) * 0.095;
  pose.armLRoll += lateralBalance + braking * 0.14 + reachL;
  pose.armRRoll -= lateralBalance + braking * 0.14 + reachR;
  const pumping = 1 - 0.36 * side - 0.24 * reverse;
  const counter = Math.sin(motion.phase - 0.5) * (0.065 * pushing + 0.04 * reverse);
  pose.armLPitch = pose.armLPitch * pumping - 0.22 * braking + counter;
  pose.armRPitch = pose.armRPitch * pumping - 0.22 * braking - counter;
  pose.elbowL -= 0.11 * side + 0.09 * reverse;
  pose.elbowR -= 0.11 * side + 0.09 * reverse;
}

/** Ease from heel/toe roll into mid-stance. A sprint has two brief aerial
 * phases per cycle; run them through the same support solver as jumps so
 * ankle flattening never pins a visibly swinging foot to the turf. */
export function locomotionSupport(
  phase: number,
  speed: number,
  gaitWeight: number,
): { left: number; right: number; flight: number } | undefined {
  if (!(gaitWeight > 0) || !(speed > 0.35) || !Number.isFinite(phase)) return undefined;
  const duty = 0.64 - unit(speed / 6.8) * 0.38;
  const cycle = phase / (Math.PI * 2);
  const uL = cycle - Math.floor(cycle);
  const uR = (uL + 0.5) % 1;
  const support = (u: number) =>
    1 - gaitWeight * (1 - smooth(u / 0.045) * smooth((duty - u) / 0.052));
  const gap = Math.max(0, 0.5 - duty);
  const sinceToeOff = Math.min(uL, uR) - duty;
  // Avoid a discontinuity at the transition from double support to flight
  // and keep a sprint's visible clearance short (not a sequence of jumps).
  const flight =
    gap > 0 && sinceToeOff > 0
      ? smooth(sinceToeOff / 0.075) *
        smooth((gap - sinceToeOff) / 0.075) *
        smooth((speed - 3.6) / 2.9) *
        gaitWeight
      : 0;
  return { left: support(uL), right: support(uR), flight };
}
