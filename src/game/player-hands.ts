export type HandSide = "L" | "R";
export type FingerIndex = 0 | 1 | 2 | 3;
export type HandJoint =
  `finger${HandSide}${FingerIndex}` | `fingerTip${HandSide}${FingerIndex}` | `thumb${HandSide}`;

export const FINGER_LENGTHS = [1.12, 1.27, 1.18, 0.92] as const;
// A wider index/middle grip and a narrower little finger improve the
// silhouette without changing topology or the articulation landmarks.
export const FINGER_RADII = [0.145, 0.149, 0.141, 0.122] as const;
export const FINGER_CENTERS_Y = [1.89, 1.98, 1.92, 1.73] as const;
export const FINGER_SPACING = 0.325;
/** Anatomical position (palm facing +Z): thumb & index sit laterally (+side), pinky medially (-side). */
export const fingerX = (index: number, radius: number, side = 1) =>
  side * (1.5 - index) * radius * FINGER_SPACING;

interface HandBoneSpec {
  joint: HandJoint;
  parent: HandJoint | `hand${HandSide}`;
  offset: readonly [number, number, number];
}

/** The same knuckle positions author the mesh and its two joint fingers. */
export function handBoneSpecs(radius: number): HandBoneSpec[] {
  const specs: HandBoneSpec[] = [];
  for (const side of ["L", "R"] as const) {
    const sign = side === "L" ? 1 : -1;
    specs.push({
      joint: `thumb${side}`,
      parent: `hand${side}`,
      offset: [sign * radius * 0.54, -radius * 0.56, radius * 0.14],
    });
    for (const index of [0, 1, 2, 3] as const) {
      specs.push({
        joint: `finger${side}${index}`,
        parent: `hand${side}`,
        offset: [fingerX(index, radius, sign), -radius * 1.29, radius * 0.05],
      });
      specs.push({
        joint: `fingerTip${side}${index}`,
        parent: `finger${side}${index}`,
        offset: [0, -radius * (0.25 + FINGER_LENGTHS[index] * 0.32), radius * 0.07],
      });
    }
  }
  return specs;
}

export const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));

export interface HandPose {
  grip: number;
  spread: number;
  wrist: number;
  pronation?: number;
  deviation?: number;
}

interface PoseableBone {
  rotation: { x: number; y: number; z: number };
}

/** Drive existing bones in place; this adds no meshes, materials or draws. */
export function applyHandPose(
  bones: Record<HandJoint, PoseableBone>,
  pose: HandPose,
  dt: number,
  onlySide?: HandSide,
): void {
  const k = 1 - Math.exp(-18 * clamp(dt, 0, 0.25));
  for (const side of ["L", "R"] as const) {
    if (onlySide && side !== onlySide) continue;
    const sign = side === "L" ? 1 : -1;
    for (const index of [0, 1, 2, 3] as const) {
      const base = bones[`finger${side}${index}`];
      const tip = bones[`fingerTip${side}${index}`];
      // The index hangs nearly straight and each finger after it folds more,
      // most of all at its middle joint. A closed fist evens them out, and no
      // athlete holds his two hands the same.
      const ease = 1 - clamp(pose.grip / 0.6, 0, 1);
      const loose = ease * [-0.19, 0.02, 0.15, 0.09][index]!;
      const curl = clamp(pose.grip + loose + (side === "R" ? 0.03 : 0), 0, 0.94);
      base.rotation.x += (-curl * (0.72 + pose.grip * 0.3) - base.rotation.x) * k;
      tip.rotation.x += (-curl * 1.42 - tip.rotation.x) * k;
      base.rotation.z +=
        (sign * (1.5 - index) * (pose.spread + ease * 0.085) - base.rotation.z) * k;
    }
    const thumb = bones[`thumb${side}`];
    thumb.rotation.x += (-pose.grip * 0.45 - thumb.rotation.x) * k;
    thumb.rotation.y += (-sign * pose.grip * 0.32 - thumb.rotation.y) * k;
    thumb.rotation.z += (-sign * pose.grip * 0.36 - thumb.rotation.z) * k;
  }
}
