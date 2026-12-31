import type { FpsSample } from "./fps-meter";

export type MatchGraphicsQuality = "baixa" | "media" | "alta";
export type MatchQualityTrend = { slow: number; healthy: number };

const STEPS: readonly MatchGraphicsQuality[] = ["baixa", "media", "alta"];

/**
 * A preset that already failed in this match stays off until the next one.
 * Média at 78 FPS looks "healthy" on the very device where Alta runs at 26, so
 * without this the match rebuilt its whole stadium up and down every few seconds.
 */
export function ceilingAfter(
  ceiling: MatchGraphicsQuality,
  from: MatchGraphicsQuality,
  to: MatchGraphicsQuality,
): MatchGraphicsQuality {
  const failed = STEPS.indexOf(to) < STEPS.indexOf(from);
  return failed && STEPS.indexOf(to) < STEPS.indexOf(ceiling) ? to : ceiling;
}

export function aboveCeiling(quality: MatchGraphicsQuality, ceiling: MatchGraphicsQuality) {
  return STEPS.indexOf(quality) > STEPS.indexOf(ceiling);
}

const RESET: MatchQualityTrend = { slow: 0, healthy: 0 };

/**
 * Evaluate gameplay FPS only: isolated shader warmups and a single bad 1% low
 * must not permanently demote an otherwise smooth 60-FPS mobile match.
 * Four consecutive poor seconds reduce one tier; eight healthy seconds
 * restore one tier. Cinematic/paused frames reset pressure counters.
 */
export function evaluateMatchQuality(
  current: MatchGraphicsQuality,
  sample: Pick<FpsSample, "now" | "avg">,
  trend: MatchQualityTrend,
  active: boolean,
): { quality: MatchGraphicsQuality; trend: MatchQualityTrend } {
  if (!active || !Number.isFinite(sample.now) || !Number.isFinite(sample.avg) || sample.now <= 0) {
    return { quality: current, trend: { ...RESET } };
  }

  const slow = sample.now < 42 && sample.avg < 50 ? trend.slow + 1 : 0;
  const healthy = sample.now >= 56 && sample.avg >= 55 ? trend.healthy + 1 : 0;
  if (slow >= 4 && current !== "baixa") {
    return { quality: current === "alta" ? "media" : "baixa", trend: { ...RESET } };
  }
  if (healthy >= 8 && current !== "alta") {
    return { quality: current === "baixa" ? "media" : "alta", trend: { ...RESET } };
  }
  return { quality: current, trend: { slow, healthy } };
}
