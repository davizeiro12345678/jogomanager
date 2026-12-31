import { describe, expect, it } from "vitest";
import { assessPerformance120 } from "./performance-120-contract";

const HEALTHY_SAMPLE = {
  fps: 126.4,
  p95: 8.4,
  p99: 10.9,
  onePercentLow: 104.2,
  over33msRatio: 0,
  stallsOver100ms: 0,
  draws: 185,
  triangles: 420_000,
  minScale: 0.85,
  maxScale: 1.0,
  errors: 0,
  interruptions: 0,
  complete: true,
};

describe("assessPerformance120", () => {
  it("passes when all 120 FPS PC 1080p criteria and operating targets are met", () => {
    const result = assessPerformance120(HEALTHY_SAMPLE);
    expect(result.passes).toBe(true);
    expect(result.reasons).toEqual([]);
    expect(result.stretch.passes).toBe(true);
    expect(result.operatingTargets).toEqual({ drawsWithin200: true, trisWithin500k: true });
  });

  it("rejects 1% low below 80, stalls over 100ms, or 3D scale below 0.80", () => {
    const result = assessPerformance120({
      ...HEALTHY_SAMPLE,
      onePercentLow: 62,
      stallsOver100ms: 1,
      minScale: 0.75,
    });
    expect(result.passes).toBe(false);
    expect(result.reasons).toContain("one-percent-low-below-80");
    expect(result.reasons).toContain("stalls-over-100ms");
    expect(result.reasons).toContain("scale-out-of-80-100-bounds");
  });
});
