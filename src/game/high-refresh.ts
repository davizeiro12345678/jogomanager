import { FrameMetrics } from "./frame-metrics";
import { resolveRuntimeSceneBudget, type RuntimeSceneBudget } from "./runtime-scene-budget";

export const MATCH_SCALES = [1, 0.95, 0.9, 0.85, 0.8] as const;
export type MatchPressure = { stage: number; scaleStep: number };
export const INITIAL_PRESSURE: MatchPressure = { stage: 0, scaleStep: 0 };

/** Keep the DOM at native resolution. Never multiply by the legacy quality scale. */
export function matchPixelRatio(width: number, height: number, dpr: number, scale: number) {
  const physical = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const cap = Math.min(physical, 1920 / Math.max(1, width), 1080 / Math.max(1, height));
  return cap * Math.max(0.8, Math.min(1, scale));
}

export function highRefreshBudget({ stage, scaleStep }: MatchPressure): RuntimeSceneBudget {
  const b = resolveRuntimeSceneBudget("alta", stage, false);
  return {
    ...b,
    resolutionScale: MATCH_SCALES[scaleStep] ?? 1,
    // Keep static architecture, textures and shadows stable while pressure changes.
    propRings: 9,
    textureScale: 1,
    flagCount: 14,
    post: stage >= 1 ? "off" : "balanced",
    shadows: true,
    heroPlayers: Math.min(3, b.heroPlayers),
    replayHeroPlayers: Math.min(4, b.replayHeroPlayers),
    weatherDensity: b.weatherDensity * (stage ? 0.59 : 0.8),
    crowdInstances: Math.round(b.crowdInstances * (stage ? 0.62 : 0.78)),
    grassChunks: Math.min(stage ? 9 : 12, b.grassChunks),
  };
}

/** All decisions are made between windows. A missing GPU timer permits one reversible
 * resolution trial. Avoid degrading pixel density when it doesn't buy frame time. */
export class HighRefreshGovernor {
  state = INITIAL_PRESSURE;
  private frames = new FrameMetrics(1200);
  private gpu = new FrameMetrics(128);
  private seconds = 0;
  private slow = 0;
  private healthy = 0;
  private cooldown = 0;
  private testMs = 0;
  private holdPixels = 0;
  private displayLimit = 0;
  resetWindow() {
    this.frames.reset();
    this.gpu.reset();
    this.seconds = 0;
    this.slow = 0;
    this.healthy = 0;
    this.testMs = 0;
    this.displayLimit = 0;
  }
  sample(dt: number, gpuMs?: number) {
    if (!Number.isFinite(dt) || dt <= 0) return this.state;
    this.frames.add(dt * 1000);
    this.seconds += dt;
    if (gpuMs !== undefined && gpuMs > 0 && Number.isFinite(gpuMs)) this.gpu.add(gpuMs);
    this.cooldown -= dt;
    this.holdPixels -= dt;
    if (this.seconds < 1.5) return this.state;
    const { frames, fps, p50, p95, meanMs } = this.frames.summary();
    const gpu = this.gpu.summary();
    this.frames.reset();
    this.gpu.reset();
    this.seconds = 0;
    if (frames < 3) return this.state;
    const known = gpu.frames >= 3;
    // Stable 60/75/90 Hz cadence with spare GPU capacity. Don't chase display vsync.
    if (p50 < 9.5) this.displayLimit = 0;
    else if (p95 - p50 < 1.25 && (!known || gpu.p95 < p50 * 0.75)) {
      const hz = [60, 75, 90, 100].find((hz) => Math.abs(1000 / hz - p50) < 0.55);
      if (hz) this.displayLimit = hz;
    }
    const target = this.displayLimit || 120;
    const budget = target === 120 ? 9 : 1100 / target;
    let { stage, scaleStep } = this.state;
    if (this.testMs > 0) {
      const helped = meanMs < this.testMs * 0.97;
      this.testMs = 0;
      if (!helped) {
        scaleStep = Math.max(0, scaleStep - 1);
        this.holdPixels = 18;
        return (this.state = { stage, scaleStep });
      }
    }
    if (this.cooldown > 0) return this.state;
    const slow = p95 > budget || fps < target * 0.995;
    this.slow = slow ? this.slow + 1 : 0;
    const spare = known ? gpu.p95 < 700 / target : p95 < budget * 0.92;
    this.healthy = !slow && spare ? this.healthy + 1 : 0;
    if (this.slow >= 2) {
      if (stage > 0 && scaleStep < 4 && (known ? gpu.p95 > 820 / target : this.holdPixels <= 0)) {
        scaleStep++;
        if (!known) this.testMs = meanMs;
      } else stage = Math.min(8, stage + 1);
      this.cooldown = 3;
      this.slow = 0;
    } else if (this.healthy >= 6 && (stage || scaleStep)) {
      if (scaleStep > 0) scaleStep--;
      else stage--;
      this.cooldown = 12;
      this.healthy = 0;
    }
    if (stage !== this.state.stage || scaleStep !== this.state.scaleStep)
      this.state = { stage, scaleStep };
    return this.state;
  }
}
