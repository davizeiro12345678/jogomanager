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
    // Dynamic skinning can block multiple display frames on a possession change.
    // Use the full animated instanced squad during live 120 Hz play. Replay
    // and the other profiles keep their independent close-up rigs.
    heroPlayers: 0,
    replayHeroPlayers: Math.min(4, b.replayHeroPlayers),
    weatherDensity: b.weatherDensity * particlesScale * 0.8,
    crowdInstances: Math.round(b.crowdInstances * (stage ? 0.62 : 0.78)),
    grassChunks: Math.min(stage ? 9 : 12, b.grassChunks),
  };
}
