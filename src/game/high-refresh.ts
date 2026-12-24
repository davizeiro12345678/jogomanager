import {
  Performance120Governor,
  PERFORMANCE_120_SCALES,
  type Performance120State,
} from "./performance-120-governor";
import {
  resolveRuntimeSceneBudget,
  STANDARD_GEOMETRY,
  type RuntimeSceneBudget,
} from "./runtime-scene-budget";
import type { CameraMode } from "./camera-modes";

export const MATCH_SCALES = PERFORMANCE_120_SCALES;
export { Performance120Governor as HighRefreshGovernor };
/** Keep the DOM at native resolution. Never multiply by the legacy quality scale. */
export function matchPixelRatio(width: number, height: number, dpr: number, scale: number) {
  const physical = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const cap = Math.min(physical, 1920 / Math.max(1, width), 1080 / Math.max(1, height));
  return cap * Math.max(0.8, Math.min(1, scale));
}

export function highRefreshBudget(
  { cpuPressure: stage, scale3d, particlesScale, shadows }: Performance120State,
  camera?: CameraMode,
): RuntimeSceneBudget {
  const b = resolveRuntimeSceneBudget("alta", stage, false);
  return {
    ...b,
    // This profile sells frame rate and keeps its own 850k triangle contract.
    geometry: STANDARD_GEOMETRY,
    resolutionScale: scale3d,
    // Keep static architecture, textures and shadows stable while pressure changes.
    propRings: 9,
    textureScale: 1,
    flagCount: 14,
    post: stage >= 1 ? "off" : "balanced",
    shadows,
    // Reserve a pair for the close duel. MatchPlayers still tests projected
    // size, visibility and actual draw headroom before promoting either rig.
    heroPlayers:
      camera === "player"
        ? 2
        : camera === "cinematic" ||
            camera === "sideline" ||
            camera === "goal" ||
            camera === "behind" ||
            camera === "rail" ||
            camera === "director"
          ? 1
          : 0,
    replayHeroPlayers: Math.min(4, b.replayHeroPlayers),
    weatherDensity: b.weatherDensity * particlesScale * 0.8,
    crowdInstances: Math.round(b.crowdInstances * (stage ? 0.62 : 0.78)),
    grassChunks: Math.min(stage ? 9 : 12, b.grassChunks),
  };
}
