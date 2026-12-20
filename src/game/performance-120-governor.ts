import { FrameMetrics } from "./frame-metrics";

export const PERFORMANCE_120_SCALES = [1.0, 0.95, 0.9, 0.85, 0.8] as const;

export interface Performance120State {
  stage: number;
  scale3d: number;
  bloomScale: number;
  particlesScale: number;
  cpuPressure: number;
  shadows: boolean;
  cpuBound: boolean;
  displayLimited: boolean;
  /** Refresh rate that caps the game, when one was recognised. */
  displayHz: number | null;
  atFloor: boolean;
}

/** Common refresh rates below 120 Hz with the frame times that identify them.
 * The bands exclude 13.9 ms, which is a 144 Hz screen missing every other frame. */
const DISPLAY_CAPS = [
  { hz: 60, from: 15.6, to: 17.6, jitter: 19.5 },
  { hz: 75, from: 13, to: 13.67, jitter: 15.6 },
  { hz: 90, from: 10.83, to: 11.39, jitter: 13 },
  { hz: 100, from: 9.75, to: 10.25, jitter: 11.7 },
] as const;

/** A steady cadence at a known refresh rate, with GPU time to spare, is the
 * screen's limit. Fewer pixels cannot make it faster. */
function displayCapFor(p50: number, p95: number, gpuP95: number | null): number | null {
  const cap = DISPLAY_CAPS.find(({ from, to }) => p50 >= from && p50 <= to);
  if (!cap || p95 >= cap.jitter) return null;
  return gpuP95 === null || gpuP95 < 720 / cap.hz ? cap.hz : null;
}

const STAGES: readonly Omit<
  Performance120State,
  "cpuBound" | "displayLimited" | "displayHz" | "atFloor"
>[] = [
  { stage: 0, scale3d: 1.0, bloomScale: 1.0, particlesScale: 1.0, cpuPressure: 0, shadows: true },
  { stage: 1, scale3d: 1.0, bloomScale: 0.65, particlesScale: 0.75, cpuPressure: 1, shadows: true },
  { stage: 2, scale3d: 0.95, bloomScale: 0.55, particlesScale: 0.7, cpuPressure: 1, shadows: true },
  { stage: 3, scale3d: 0.9, bloomScale: 0.5, particlesScale: 0.65, cpuPressure: 2, shadows: true },
  { stage: 4, scale3d: 0.85, bloomScale: 0.45, particlesScale: 0.6, cpuPressure: 2, shadows: true },
  { stage: 5, scale3d: 0.8, bloomScale: 0.4, particlesScale: 0.55, cpuPressure: 3, shadows: true },
  {
    stage: 6,
    scale3d: 0.8,
    bloomScale: 0.35,
    particlesScale: 0.45,
    cpuPressure: 4,
    shadows: false,
  },
];

export class Performance120Governor {
  stage = 0;
  cpuBound = false;
  displayLimited = false;
  private displayHz: number | null = null;
  private window = new FrameMetrics(900);
  private gpuWindow = new FrameMetrics(900);
  private elapsed = 0;
  private cooldown = 0.75;
  private slow = 0;
  private fast = 0;
  private experimentalPrevFps: number | null = null;
  private experimentalPrevStage: number | null = null;
  private cappedWindows = 0;
  private retryIn = 0;

  private published: Performance120State | null = null;
  state(): Performance120State {
    if (
      this.published &&
      this.stage === this.published.stage &&
      this.displayLimited === this.published.displayLimited &&
      this.displayHz === this.published.displayHz &&
      this.cpuBound === this.published.cpuBound
    )
      return this.published;
    const base = STAGES[Math.min(STAGES.length - 1, Math.max(0, this.stage))]!;
    return (this.published = {
      ...base,
      scale3d: Math.max(0.8, Math.min(1.0, base.scale3d)),
      cpuBound: this.cpuBound,
      displayLimited: this.displayLimited,
      displayHz: this.displayLimited ? this.displayHz : null,
      atFloor: this.stage >= STAGES.length - 1,
    });
  }

  resetWindow() {
    this.window.reset();
    this.gpuWindow.reset();
    this.elapsed = 0;
    this.experimentalPrevStage = null;
    this.experimentalPrevFps = null;
    this.cappedWindows = 0;
    this.displayLimited = false;
    this.displayHz = null;
    this.slow = 0;
    this.fast = 0;
  }

  sample(dt: number, gpuMs?: number | null): Performance120State {
    if (!Number.isFinite(dt) || dt <= 0) return this.state();
    this.retryIn -= dt;
    this.cooldown -= dt;
    this.elapsed += dt;
    this.window.add(dt * 1000);
    if (gpuMs !== undefined && gpuMs !== null && Number.isFinite(gpuMs) && gpuMs > 0) {
      this.gpuWindow.add(gpuMs);
    }
    if (this.elapsed < 1.5) return this.state();

    const { p50, p95, fps, frames } = this.window.summary();
    const gpuSummary = this.gpuWindow.summary();
    this.window.reset();
    this.gpuWindow.reset();
    this.elapsed = 0;

    if (frames < 12) return this.state();

    // Detect a display cap below 120 Hz without overriding the user's saved 120 target.
    const cap = displayCapFor(p50, p95, gpuSummary.frames < 8 ? null : gpuSummary.p95);
    this.cappedWindows = cap === null ? 0 : cap === this.displayHz ? this.cappedWindows + 1 : 1;
    this.displayHz = cap;
    this.displayLimited = this.cappedWindows >= 2;

    if (gpuSummary.frames >= 8) {
      // A single shader spike in a small window must not drive a permanent
      // pixel cut. Preserve the native pitch when most GPU samples have headroom.
      const spareGpu = gpuSummary.p50 <= 5.5 && gpuSummary.p95 <= 9;
      if (spareGpu && (p95 > 9 || fps < 119.4)) this.retryIn = 18;
      if (gpuSummary.p50 >= 6.5) this.retryIn = 0;
      this.cpuBound = this.retryIn > 0;
      this.experimentalPrevStage = null;
      this.experimentalPrevFps = null;
    } else if (this.experimentalPrevFps !== null && this.experimentalPrevStage !== null) {
      if (fps < this.experimentalPrevFps * 1.03 && this.stage > this.experimentalPrevStage) {
        this.cpuBound = true;
        this.stage = this.experimentalPrevStage;
        this.retryIn = 18;
      } else {
        this.cpuBound = false;
      }
      this.experimentalPrevFps = null;
      this.experimentalPrevStage = null;
    }

    if (this.cooldown > 0 || this.displayLimited) return this.state();
    if (this.retryIn <= 0 && gpuSummary.frames < 8) this.cpuBound = false;
    const isSlow = p95 > 9.0 || fps < 119.4;
    const isHealthy = p95 < 7.2 && fps >= 122;

    this.slow = isSlow ? this.slow + 1 : 0;
    this.fast = isHealthy ? this.fast + 1 : 0;

    // A CPU bottleneck can appear after GPU pressure already drove us to
    // stages 5 or 6. At that point another pixel cut cannot improve cadence.
    // Only restore pixels with confirmed GPU headroom, never after a blind trial.
    if (
      this.slow >= 2 &&
      this.cpuBound &&
      this.stage > 1 &&
      gpuSummary.frames >= 8 &&
      gpuSummary.p50 <= 5.5 &&
      gpuSummary.p95 <= 9
    ) {
      this.stage--;
      this.cooldown = 3;
      this.slow = 0;
      return this.state();
    }

    if (this.slow >= 2 && this.stage < STAGES.length - 1) {
      if (this.cpuBound && STAGES[this.stage + 1]!.scale3d < STAGES[this.stage]!.scale3d) {
        return this.state();
      }
      if (gpuSummary.frames < 8 && STAGES[this.stage + 1]!.scale3d < STAGES[this.stage]!.scale3d) {
        this.experimentalPrevFps = fps;
        this.experimentalPrevStage = this.stage;
      }
      this.stage += 1;
      this.cooldown = 3;
      this.slow = 0;
      this.fast = 0;
    } else if (this.fast >= 6 && this.stage > 0) {
      this.stage -= 1;
      this.cooldown = 12;
      this.fast = 0;
      this.slow = 0;
    }

    return this.state();
  }
}
