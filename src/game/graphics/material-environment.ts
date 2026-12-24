import { Material, type Scene } from "three";

const scenes = new WeakSet<Scene>();

/**
 * three.js lights a material that has no `envMap` of its own with
 * `scene.environmentIntensity` and ignores the material's `envMapIntensity`, so
 * hair, skin, grass and lacquer all mirrored the stadium at full strength.
 * Setting the scene value as each material is drawn gives every one the strength
 * it declares, without a texture reference that would split draw batches.
 */
Material.prototype.onBeforeRender = function (
  this: Material & { envMapIntensity?: number },
  _renderer,
  scene,
) {
  if (scenes.has(scene)) scene.environmentIntensity = this.envMapIntensity ?? 1;
};

/** What the pitch, stands and kits ask for on average. */
const TYPICAL_REFLECTION = 0.45;

/**
 * Only the match scene opts in; other canvases keep the look they were tuned
 * for. WebGPU never calls the material hook, so it stays at the typical value.
 */
export function honourMaterialEnvironment(scene: Scene): () => void {
  scenes.add(scene);
  scene.environmentIntensity = TYPICAL_REFLECTION;
  return () => {
    scenes.delete(scene);
    scene.environmentIntensity = 1;
  };
}
