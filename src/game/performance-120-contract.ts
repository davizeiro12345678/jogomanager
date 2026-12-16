export interface Performance120Sample {
  fps: number;
  p95: number;
  p99: number;
  onePercentLow: number;
  over33msRatio: number;
  stallsOver100ms: number;
  draws: number;
  triangles: number;
  minScale: number;
  maxScale: number;
  errors: number;
  interruptions: number;
  complete: boolean;
}

export function assessPerformance120(sample: Performance120Sample) {
  const reasons: string[] = [];
  if (!sample.complete) reasons.push("measurement-incomplete");
  if (sample.interruptions > 0) reasons.push("visibility-interrupted");
  if (sample.errors > 0) reasons.push("runtime-errors-present");
  if (!Number.isFinite(sample.fps) || sample.fps < 120) reasons.push("mean-fps-below-120");
  if (!Number.isFinite(sample.p95) || sample.p95 <= 0 || sample.p95 > 9.0)
    reasons.push("p95-above-9ms");
  if (!Number.isFinite(sample.p99) || sample.p99 <= 0 || sample.p99 > 12.5)
    reasons.push("p99-above-12.5ms");
  if (!Number.isFinite(sample.onePercentLow) || sample.onePercentLow < 80)
    reasons.push("one-percent-low-below-80");
  if (!Number.isFinite(sample.over33msRatio) || sample.over33msRatio > 0.001)
    reasons.push("over-33ms-ratio-above-0.1pct");
  if (!Number.isFinite(sample.stallsOver100ms) || sample.stallsOver100ms > 0)
    reasons.push("stalls-over-100ms");
  if (!Number.isFinite(sample.draws) || sample.draws > 260) reasons.push("draws-above-260");
  if (!Number.isFinite(sample.triangles) || sample.triangles > 850_000)
    reasons.push("triangles-above-850k");
  if (
    !Number.isFinite(sample.minScale) ||
    !Number.isFinite(sample.maxScale) ||
    sample.minScale < 0.8 ||
    sample.maxScale > 1.0
  ) {
    reasons.push("scale-out-of-80-100-bounds");
  }

  const stretchReasons = [...reasons];
  if (!Number.isFinite(sample.onePercentLow) || sample.onePercentLow < 100)
    stretchReasons.push("one-percent-low-below-100");

  return {
    passes: reasons.length === 0,
    reasons,
    stretch: {
      targetOnePercentLow: 100,
      passes: stretchReasons.length === 0,
      reasons: stretchReasons,
    },
    operatingTargets: {
      drawsWithin200: Number.isFinite(sample.draws) && sample.draws <= 200,
      trisWithin500k: Number.isFinite(sample.triangles) && sample.triangles <= 500_000,
    },
  };
}
