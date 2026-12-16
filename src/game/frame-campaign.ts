import { FrameMetrics } from "./frame-metrics";
import { validMatchRulesRevision, type MatchRulesRevision } from "./match-execution-contract";

export interface FrameCampaignContext {
  phase: "match" | "cutscene";
  key: string;
  quality: string;
  rulesRevision?: MatchRulesRevision | undefined;
}

export interface ScaleTransitionEvent {
  scale: number;
  reason: string;
  atMs: number;
}

const MAX_SCALE_TRANSITIONS = 256;

let campaignSequence = 0;

/** Cumulative statistics are calculated from frame intervals, never by
 * averaging window percentiles/lows. A bounded overflow is explicitly partial. */
export class FrameCampaign {
  private readonly metrics: FrameMetrics;
  private readonly gpuMetrics: FrameMetrics;
  private context: Readonly<FrameCampaignContext> | null = null;
  private id = 0;
  private last: number | null = null;
  private suspended = false;
  private interruptions = 0;
  private framesOver33ms = 0;
  private stallsOver100ms = 0;
  private currentScale: number | null = null;
  private scaleChangedAtMs: number | null = null;
  private scaleDurationsMs: Record<string, number> = {};
  private scaleTransitions: ScaleTransitionEvent[] = [];

  constructor(capacity = 90_000) {
    this.metrics = new FrameMetrics(capacity);
    this.gpuMetrics = new FrameMetrics(capacity);
  }

  switchContext(context: FrameCampaignContext) {
    if (context.rulesRevision !== undefined && !validMatchRulesRevision(context.rulesRevision))
      throw new RangeError("Unknown frame campaign rules revision");
    if (
      this.context?.key === context.key &&
      this.context.phase === context.phase &&
      this.context.quality === context.quality &&
      this.context.rulesRevision === context.rulesRevision
    )
      return null;
    const previous = this.context ? this.snapshot(true) : null;
    this.metrics.reset();
    this.gpuMetrics.reset();
    this.context = Object.freeze({ ...context });
    this.id = ++campaignSequence;
    this.last = null;
    this.suspended = false;
    this.interruptions = 0;
    this.framesOver33ms = 0;
    this.stallsOver100ms = 0;
    this.currentScale = null;
    this.scaleChangedAtMs = null;
    this.scaleDurationsMs = {};
    this.scaleTransitions = [];
    return previous;
  }

  recordScaleChange(scale: number, reason: string, nowMs: number) {
    if (!Number.isFinite(scale) || !Number.isFinite(nowMs)) return;
    const rounded = Math.round(scale * 100) / 100;
    if (
      this.currentScale !== null &&
      this.scaleChangedAtMs !== null &&
      nowMs >= this.scaleChangedAtMs
    ) {
      const key = this.currentScale.toFixed(2);
      this.scaleDurationsMs[key] =
        (this.scaleDurationsMs[key] ?? 0) + (nowMs - this.scaleChangedAtMs);
    }
    if (this.currentScale !== rounded) {
      if (this.scaleTransitions.length < MAX_SCALE_TRANSITIONS) {
        this.scaleTransitions.push({ scale: rounded, reason, atMs: nowMs });
      }
      this.currentScale = rounded;
    }
    this.scaleChangedAtMs = nowMs;
  }

  recordGpuMs(ms: number) {
    if (!this.context || !Number.isFinite(ms) || ms <= 0) return;
    this.gpuMetrics.add(ms);
  }

  recordInterval(ms: number) {
    if (!this.context) throw new Error("A frame campaign needs a context before sampling");
    this.metrics.add(ms);
    if (Number.isFinite(ms) && ms > 0) {
      this.suspended = false;
      if (ms > 33.33) this.framesOver33ms += 1;
      if (ms > 100) this.stallsOver100ms += 1;
    }
  }

  interrupt() {
    if (!this.context) return;
    if (!this.suspended) this.interruptions += 1;
    this.suspended = true;
    this.last = null;
  }

  observeFrame(now: number, context: FrameCampaignContext, suspended = false) {
    const previous = this.switchContext(context);
    if (!Number.isFinite(now)) {
      this.metrics.add(Number.NaN);
      return { previous, intervalMs: 0 };
    }
    if (suspended) {
      this.interrupt();
      return { previous, intervalMs: 0 };
    }
    this.suspended = false;
    const intervalMs = this.last === null ? 0 : now - this.last;
    if (this.last !== null) {
      this.metrics.add(intervalMs);
      if (Number.isFinite(intervalMs) && intervalMs > 0) {
        if (intervalMs > 33.33) this.framesOver33ms += 1;
        if (intervalMs > 100) this.stallsOver100ms += 1;
      }
    }
    this.last = now;
    return { previous, intervalMs: Math.max(0, intervalMs) };
  }

  snapshot(includeRaw = false) {
    const summary = this.metrics.summary();
    const gpu = this.gpuMetrics.summary();
    const validFrames = Math.max(1, summary.coverage.observedFrames);
    return {
      id: this.id,
      context: this.context,
      interruptions: this.interruptions,
      summary,
      spikes: {
        framesOver33ms: this.framesOver33ms,
        stallsOver100ms: this.stallsOver100ms,
        over33msRatio: summary.coverage.observedFrames > 0 ? this.framesOver33ms / validFrames : 0,
      },
      scaleTelemetry:
        this.currentScale !== null
          ? {
              currentScale: this.currentScale,
              transitions: [...this.scaleTransitions],
              durationsMs: { ...this.scaleDurationsMs },
            }
          : null,
      gpuSummary: gpu.coverage.observedFrames > 0 ? gpu : null,
      quantilesScope: summary.coverage.completeDistribution
        ? ("whole-campaign" as const)
        : ("newest-retained-intervals-only" as const),
      rawScope: "chronological retained frame intervals in milliseconds" as const,
      ...(includeRaw ? { rawFrameMs: this.metrics.rawFrameMs() } : {}),
    };
  }
}
