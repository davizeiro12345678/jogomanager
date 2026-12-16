import {
  Performance120Governor,
  PERFORMANCE_120_SCALES,
  type Performance120State,
} from "./performance-120-governor";
import { resolveRuntimeSceneBudget, type RuntimeSceneBudget } from "./runtime-scene-budget";

export const MATCH_SCALES = PERFORMANCE_120_SCALES;
export { Performance120Governor as HighRefreshGovernor };
/** Keep the DOM at native resolution. Never multiply by the legacy quality scale. */
export function matchPixelRatio(width: number, height: number, dpr: number, scale: number) {
  const physical = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const cap = Math.min(physical, 1920 / Math.max(1, width), 1080 / Math.max(1, height));
  return cap * Math.max(0.8, Math.min(1, scale));
}

export function highRefreshBudget({
  cpuPressure: stage,
  cpuBound,
  scale3d,
  particlesScale,
  shadows,
}: Performance120State): RuntimeSceneBudget {
  const b = resolveRuntimeSceneBudget("alta", stage, false);
  return {
    ...b,
    resolutionScale: scale3d,
    // Keep static architecture, textures and shadows stable while pressure changes.
    propRings: 9,
    textureScale: 1,
    flagCount: 14,
    post: stage >= 1 ? "off" : "balanced",
    shadows,
    // Avoid building and discarding individual skeletons on every new possession
    // when timing already points to CPU-side pressure. Keep replay detail independent.
    heroPlayers: cpuBound && stage >= 1 ? 0 : Math.min(3, b.heroPlayers),
    replayHeroPlayers: Math.min(4, b.replayHeroPlayers),
    weatherDensity: b.weatherDensity * particlesScale * 0.8,
    crowdInstances: Math.round(b.crowdInstances * (stage ? 0.62 : 0.78)),
    grassChunks: Math.min(stage ? 9 : 12, b.grassChunks),
  };
}
