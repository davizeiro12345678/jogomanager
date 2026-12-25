import type * as THREE from "three";
import { bodyJoints, castBody } from "@/game/athlete-capsules";
import type { Proportions } from "@/game/player-model";
import type { PitchShadows } from "./pitch-shadows";

// The rig stands in portraits and scenes too, where no pitch is drawn. It only
// needs this file; the shadows themselves come with the match.

/** Draw order of whoever stands on the pitch: after the shadows, or the sheet
 * would cut a dark line across every boot at the height of the leaves. */
export const OVER_SHADOWS = 2;

/** Reads finished joints right before the draw, when every rig has posed. */
type ShadowCaster = (shadows: PitchShadows) => void;

export function castersOf(scene: THREE.Object3D): Set<ShadowCaster> {
  return (scene.userData["pitchCasters"] ??= new Set<ShadowCaster>()) as Set<ShadowCaster>;
}

export function castOnPitch(scene: THREE.Object3D, caster: ShadowCaster): () => void {
  const casters = castersOf(scene).add(caster);
  return () => void casters.delete(caster);
}

/** The same capsules for a skinned skeleton, from its posed bones. */
export function castRigOnPitch(
  scene: THREE.Object3D,
  bones: Readonly<Record<string, THREE.Object3D>>,
  p: Proportions,
  standing?: () => boolean,
): () => void {
  const joints = bodyJoints(bones);
  return castOnPitch(scene, (shadows) => {
    if (standing?.() === false) return;
    castBody(shadows, joints, p);
  });
}
