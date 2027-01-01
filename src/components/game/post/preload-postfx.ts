export const loadPostEffects = () => import("./post-effects");

/** Preload the WebGL postprocessing chunk without mounting it yet. */
export function preloadPostFX(): void {
  void loadPostEffects();
}
