import { assessPerformance120 } from "./performance-120-contract";
import type { FrameMetrics } from "./frame-metrics";
import { MATCH_SCALES } from "./high-refresh";
type Metrics = ReturnType<FrameMetrics["summary"]>;
export class RefreshCampaign {
  readonly samples = new Float64Array(MATCH_SCALES.length);
  changes = 0;
  private last = -1;
  private invalid = 0;
  private peakTriangles = 0;
  record(width: number, height: number, ms: number, triangles: number) {
    const index = MATCH_SCALES.findIndex(
      (s) => Math.floor(1920 * s) === width && Math.floor(1080 * s) === height,
    );
    if (index < 0) {
      this.invalid++;
      return;
    }
    if (this.last >= 0 && this.last !== index) this.changes++;
    this.last = index;
    this.samples[index]! += ms;
    this.peakTriangles = Math.max(this.peakTriangles, triangles);
  }
  report(
    m: Metrics,
    inputs: {
      physical: boolean;
      uninterrupted: boolean;
      warmupMs: number;
      measurementMs: number;
      complete: boolean;
      maxDraws: number;
      stable: boolean;
      errors?: number;
    },
  ) {
    const reasons: string[] = [];
    if (!inputs.physical) reasons.push("gpu");
    if (
      !inputs.complete ||
      !inputs.uninterrupted ||
      !inputs.stable ||
      inputs.warmupMs < 60000 ||
      inputs.measurementMs < 300000 ||
      m.coverage.observedMs < inputs.measurementMs - 1 ||
      !m.coverage.completeDistribution ||
      m.coverage.invalidSamples
    )
      reasons.push("protocol");
    if (this.invalid || this.last < 0) reasons.push("resolution");
    if (m.fps < 120 || m.p95 > 9 || m.p99 > 12.5 || m.onePercentLow < 80) reasons.push("cadence");
    if (m.framesOver33Ms > m.frames * 0.001 || m.framesOver100Ms) reasons.push("stalls");
    if (inputs.maxDraws > 260 || this.peakTriangles > 850000) reasons.push("scene");
    const used = MATCH_SCALES.filter((_, i) => this.samples[i]! > 0);
    const quality = assessPerformance120({
      ...m,
      over33msRatio: m.framesOver33Ms / Math.max(1, m.frames),
      stallsOver100ms: m.framesOver100Ms,
      draws: inputs.maxDraws,
      triangles: this.peakTriangles,
      minScale: Math.min(...used),
      maxScale: Math.max(...used),
      errors: inputs.errors ?? 0,
      interruptions: inputs.uninterrupted ? 0 : 1,
      complete: inputs.complete,
    });
    if (inputs.errors) reasons.push("runtime");
    return {
      quality,
      singleRunPass: reasons.length === 0 && quality.passes,
      reasons,
      scaleChanges: this.changes,
      invalidSizeFrames: this.invalid,
      peakTriangles: this.peakTriangles,
      msByPercent: Object.fromEntries(
        MATCH_SCALES.map((s, i) => [Math.round(s * 100), this.samples[i]]),
      ),
    };
  }
}
