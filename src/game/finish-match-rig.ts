import { BufferAttribute } from "three";

import { AthleteCloth } from "./athlete-cloth";
import type { Proportions } from "./player-model";
import type { RigSkin } from "./rig-skin";

/** Bone numbers in half the memory, still floats and still exact. In full ones
 * a roster would outgrow the pool, and each cut would rebuild an athlete. An
 * older browser has no such array and keeps the full ones: three's own stand-in
 * for it reaches WebGPU as whole numbers and bends the athlete on wrong bones. */
function packBoneNumbers(skin: RigSkin): void {
  // Typed as its wider sibling, which the language library of the project knows.
  const { Float16Array: Half } = globalThis as unknown as {
    Float16Array?: Float32ArrayConstructor;
  };
  if (!Half) return;
  for (const { geometry } of skin.all) {
    const whole = geometry.getAttribute("skinIndex").array;
    geometry.setAttribute("skinIndex", new BufferAttribute(new Half(whole), 4));
  }
}

/** Finishes a built rig for the pool: compact buffers, then the garments whose
 * morph buffers it also retains. */
export function finishMatchRig(skin: RigSkin, P: Proportions, clothPhysics: boolean): AthleteCloth {
  packBoneNumbers(skin);
  return new AthleteCloth(skin, P, clothPhysics);
}
