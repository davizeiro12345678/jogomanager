import * as THREE from "three";

type Side = "L" | "R";
export type CorrectiveJoint =
  `${"shoulder" | "elbow" | "hip" | "knee" | "wrist" | "ankle"}Volume${Side}`;
type Driver = `${"arm" | "fore" | "leg" | "knee" | "hand" | "ankle"}${Side}`;
export type TwistJoint = `forearmTwist${Side}`;

/** Half-angle helper bones preserve the joint's cross-section when ordinary
 * linear skinning would collapse it. They share the existing four-weight GPU
 * skinning pass: no vertex uploads, extra surfaces or per-frame allocations. */
export const CORRECTIVE_DRIVERS: readonly {
  joint: CorrectiveJoint;
  driver: Driver;
  bulge: number;
}[] = (["L", "R"] as const).flatMap((side) => [
  { joint: `shoulderVolume${side}`, driver: `arm${side}`, bulge: 0.045 },
  { joint: `elbowVolume${side}`, driver: `fore${side}`, bulge: 0.08 },
  { joint: `hipVolume${side}`, driver: `leg${side}`, bulge: 0.055 },
  { joint: `kneeVolume${side}`, driver: `knee${side}`, bulge: 0.085 },
  { joint: `wristVolume${side}`, driver: `hand${side}`, bulge: 0.025 },
  { joint: `ankleVolume${side}`, driver: `ankle${side}`, bulge: 0.025 },
]);

/** The hand is modelled palm forward. A hanging arm turns it toward the thigh. */
export const RELAXED_PRONATION = 1.28;
const PALMS_FORWARD = /^(catch|save|saveHigh|diveLeft|diveRight|throwIn)$/;

/** Forearm rotation an action rests on, before its own hand pose is added. */
export function neutralPronationFor(action: string | null): number {
  return action !== null && PALMS_FORWARD.test(action) ? 0 : RELAXED_PRONATION;
}

/** Palms turn over a few frames; a save must not flip them between two. */
export function easePronation(current: number, target: number, dt: number): number {
  return target + (current - target) * Math.exp(-14 * Math.max(0, dt));
}

/** Share of the hand's twist at the wrist ring, between the ulna and the palm. */
const FOREARM_TWIST = 0.82;
const WRIST_TWIST = 0.91;

const rest = new THREE.Quaternion();
const swing = new THREE.Quaternion();
const twist = new THREE.Quaternion();
const twistAxis = new THREE.Vector3(0, 1, 0);
const twistSides = ["L", "R"] as const;

/** Signed rotation about the forearm's length, -PI..PI. */
function twistAngle(q: THREE.Quaternion): number {
  const length = Math.hypot(q.y, q.w);
  const angle = length < 1e-6 ? 0 : 2 * Math.atan2(q.y / length, q.w / length);
  return THREE.MathUtils.euclideanModulo(angle + Math.PI, Math.PI * 2) - Math.PI;
}

export function updateRigCorrectives(
  bones: Record<CorrectiveJoint | Driver | TwistJoint, THREE.Bone>,
): void {
  for (const { joint, driver, bulge } of CORRECTIVE_DRIVERS) {
    const helper = bones[joint];
    let q = bones[driver].quaternion;
    if (joint === "wristVolumeL" || joint === "wristVolumeR") {
      // Halving the whole rotation would turn the wrist ring back behind the
      // ulna and pinch the forearm. Only the bend is halved here.
      const angle = twistAngle(q);
      swing.copy(q).multiply(twist.setFromAxisAngle(twistAxis, -angle));
      helper.quaternion
        .slerpQuaternions(rest, swing, 0.5)
        .multiply(twist.setFromAxisAngle(twistAxis, angle * WRIST_TWIST));
      q = swing;
    } else {
      helper.quaternion.slerpQuaternions(rest, q, 0.5);
    }
    // The broad part stays small even at a full fold; the half rotation,
    // rather than a large scale, does most of the volume correction.
    const angle = q.angleTo(rest);
    const flex = Math.min(1, angle / 2.2);
    // At the middle of a bend, 30% linear skinning loses cos(angle / 2)
    // of the radius. Compensate on the existing 70% bisector influence,
    // separately across each compressed axis. Bone length remains fixed.
    const correction = Math.min(1.38, (1 - 0.3 * Math.cos(angle * 0.5)) / 0.7) - 1;
    const axisLength = q.x * q.x + q.y * q.y + q.z * q.z;
    const axisX = axisLength > 1e-8 ? (q.x * q.x) / axisLength : 0;
    const axisZ = axisLength > 1e-8 ? (q.z * q.z) / axisLength : 0;
    const muscle = bulge * flex * flex * 0.35;
    helper.scale.set(
      1 + correction * (1 - axisX) + muscle,
      1,
      1 + correction * (1 - axisZ) + muscle,
    );
  }
  for (const side of twistSides) {
    // Swing/twist decomposition about the forearm's length. Wrist flexion
    // cannot drag the elbow: only pronation reaches this child of the ulna.
    const signed = twistAngle(bones[`hand${side}`].quaternion);
    bones[`forearmTwist${side}`].quaternion.setFromAxisAngle(
      twistAxis,
      THREE.MathUtils.clamp(signed, -1.6, 1.6) * FOREARM_TWIST,
    );
  }
}

/** Upper body follows an aerial save instead of cancelling its line of action. */
export function spineRollForAction(roll: number, action: string | null): number {
  return -roll * (action === "diveLeft" || action === "diveRight" ? 0.14 : 0.35);
}
