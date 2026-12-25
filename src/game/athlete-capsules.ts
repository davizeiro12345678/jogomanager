import type { Matrix4, Object3D } from "three";
import type { Proportions } from "./player-model";

type Joint = Matrix4;
/** From a point down one joint's own axis to a point down another's, each with a
 * radius; the last four move the ends sideways and forwards. */
type Segment = [
  from: Joint,
  y0: number,
  r0: number,
  to: Joint,
  y1: number,
  r1: number,
  x0?: number,
  x1?: number,
  z0?: number,
  z1?: number,
];

/** Takes the thirteen capsules an athlete is made of for the light: the shadow on
 * the grass and the shade of the body on itself read the same ones. */
export interface CapsuleSink {
  capsule(...segment: Segment): void;
}
export const BODY_CAPSULES = 13;

/** Position and radius of both ends, in the world: eight numbers. */
export function writeCapsule(
  out: Float32Array,
  at: number,
  [from, y0, r0, to, y1, r1, x0 = 0, x1 = 0, z0 = 0, z1 = 0]: Segment,
): void {
  const a = from.elements;
  const b = to.elements;
  for (let i = 0; i < 3; i++) {
    out[at + i] = a[i]! * x0 + a[i + 4]! * y0 + a[i + 8]! * z0 + a[i + 12]!;
    out[at + i + 4] = b[i]! * x1 + b[i + 4]! * y1 + b[i + 8]! * z1 + b[i + 12]!;
  }
  out[at + 3] = r0;
  out[at + 7] = r1;
}

/** Two columns from pelvis to shoulders turn with the trunk; then the head, from
 * the jaw to the crown, which is wide enough to close the neck under it. */
export function castTrunk(
  sink: CapsuleSink,
  hips: Joint,
  chest: Joint,
  neck: Joint,
  p: Proportions,
): void {
  for (let x = -1; x < 2; x += 2)
    sink.capsule(
      hips,
      p.hipH * -0.3,
      p.chestD,
      chest,
      p.chestLen * 0.62,
      p.chestD,
      x * p.hipW * 0.24,
      x * p.chestW * 0.56,
    );
  const jaw = p.neckLen + p.headR * 0.62;
  sink.capsule(neck, jaw, p.headR * 0.9, neck, jaw + p.headR * 0.4, p.headR);
}

export function castLimbs(
  sink: CapsuleSink,
  arm: Joint,
  fore: Joint,
  thigh: Joint,
  shin: Joint,
  ankle: Joint,
  p: Proportions,
): void {
  const { armR, legR, footH, footLen } = p;
  sink.capsule(arm, 0, armR * 1.3, fore, 0, armR);
  sink.capsule(fore, 0, armR, fore, -p.foreArm - p.handR * 1.6, armR * 0.6);
  sink.capsule(thigh, 0, legR * 1.5, shin, 0, legR);
  sink.capsule(shin, 0, legR, ankle, 0, legR * 0.6);
  sink.capsule(
    ankle,
    footH * -0.4,
    footH * 0.4,
    ankle,
    footH * -0.5,
    footH * 0.35,
    0,
    0,
    footLen * -0.16,
    footLen * 0.5,
  );
}

type BodyJoints = {
  trunk: [Joint, Joint, Joint];
  limbs: [Joint, Joint, Joint, Joint, Joint][];
};

/** The joints of a skinned skeleton, by the names of its bones. */
export function bodyJoints(bones: Readonly<Record<string, Object3D>>): BodyJoints {
  const joints = (...names: string[]) => names.map((name) => bones[name]!.matrixWorld);
  return {
    trunk: joints("hips", "chest", "neck") as BodyJoints["trunk"],
    limbs: ["L", "R"].map((side) =>
      joints(...["arm", "fore", "leg", "knee", "ankle"].map((name) => name + side)),
    ) as BodyJoints["limbs"],
  };
}

export function castBody(sink: CapsuleSink, joints: BodyJoints, p: Proportions): void {
  castTrunk(sink, ...joints.trunk, p);
  for (const limb of joints.limbs) castLimbs(sink, ...limb, p);
}
