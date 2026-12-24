export const loadPostEffects = () => import("./PostFX");

/** Preload the WebGL postprocessing chunk without mounting it yet. */
export function preloadPostFX(): void {
  void loadPostEffects();
}
