import { acquirePresentationLanes } from "./presentation-lanes";
import { rigSectionVertexCount } from "./rig-section-kernel";
import type { GeometryBatch } from "./rig-geometry.worker";

export interface GeometryBatchResult {
  sections: { part: string; packed: ArrayBuffer; backend: string }[];
  retainedBytes: number;
  degraded: boolean;
}
type Pending = { request: GeometryBatch; resolve: (result: GeometryBatchResult | null) => void };
/** One active batch plus a replaceable pending batch. All settlements are bounded. */
export class RigGeometryWorkerClient {
  private worker: Worker | null = null;
  private active: Pending | null = null;
  private pending: Pending | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private release: (() => void) | null = null;
  private abort = new AbortController();
  private disposed = false;
  private sequence = 0;
  private starting = false;
  private workerRoundTripStartedAt: number | null = null;
  readonly stats = {
    requests: 0,
    completed: 0,
    dropped: 0,
    timeouts: 0,
    retainedBytes: 0,
    laneWaitMs: 0,
    workerRoundTripMs: 0,
    responseValidationMs: 0,
    inputBytes: 0,
    outputBytes: 0,
  };
  constructor(
    private readonly create = () =>
      new Worker(new URL("./rig-geometry.worker.ts", import.meta.url), { type: "module" }),
    private readonly reserve = (signal: AbortSignal) => acquirePresentationLanes(1, signal),
    private readonly deadlineMs = 3000,
  ) {}
  request(batch: Omit<GeometryBatch, "id">): Promise<GeometryBatchResult | null> {
    if (this.disposed) return Promise.resolve(null);
    return new Promise((resolve) => {
      const job = { request: { ...batch, id: ++this.sequence }, resolve };
      this.stats.requests++;
      this.stats.inputBytes += batch.sections.reduce(
        (total, section) => total + section.input.rings.byteLength,
        0,
      );
      if (this.pending) {
        this.pending.resolve(null);
        this.stats.dropped++;
      }
      this.pending = job;
      void this.drain();
    });
  }
  private async drain() {
    if (this.disposed || this.active || this.starting || !this.pending) return;
    if (!this.worker) {
      this.starting = true;
      try {
        const laneWaitStartedAt = performance.now();
        this.release = await this.reserve(this.abort.signal);
        this.stats.laneWaitMs += Math.max(0, performance.now() - laneWaitStartedAt);
        if (!this.release || this.disposed) {
          this.release?.();
          this.release = null;
          this.dispose();
          return;
        }
        this.worker = this.create();
        this.worker.onerror = () => this.dispose();
        this.worker.onmessageerror = () => this.dispose();
        this.worker.onmessage = ({ data }) => {
          const job = this.active;
          if (!job || data?.id !== job.request.id) return;
          if (this.workerRoundTripStartedAt !== null) {
            this.stats.workerRoundTripMs += Math.max(
              0,
              performance.now() - this.workerRoundTripStartedAt,
            );
            this.workerRoundTripStartedAt = null;
          }
          clearTimeout(this.timer);
          this.timer = undefined;
          this.active = null;
          const validationStartedAt = performance.now();
          if (Array.isArray(data.sections))
            this.stats.outputBytes += data.sections.reduce(
              (total: number, section: { packed?: unknown }) =>
                total + (section.packed instanceof ArrayBuffer ? section.packed.byteLength : 0),
              0,
            );
          const valid =
            Array.isArray(data.sections) &&
            data.sections.length === job.request.sections.length &&
            Number.isSafeInteger(data.retainedBytes) &&
            data.retainedBytes >= 0 &&
            data.retainedBytes <= 8 * 1024 * 1024 &&
            typeof data.degraded === "boolean" &&
            data.sections.every(
              (s: GeometryBatchResult["sections"][number], i: number) =>
                s.part === job.request.sections[i]!.part &&
                (s.backend === "rust" || s.backend === "typescript") &&
                s.packed instanceof ArrayBuffer &&
                s.packed.byteLength ===
                  rigSectionVertexCount(job.request.sections[i]!.input) * 20 &&
                new Float32Array(s.packed).every(Number.isFinite),
            );
          this.stats.responseValidationMs += Math.max(0, performance.now() - validationStartedAt);
          if (valid) {
            this.stats.completed++;
            this.stats.retainedBytes = Math.min(
              8 * 1024 * 1024,
              Math.max(0, Number(data.retainedBytes) || 0),
            );
          }
          job.resolve(valid ? data : null);
          void this.drain();
        };
      } catch {
        this.dispose();
        return;
      } finally {
        this.starting = false;
      }
    }
    if (!this.pending || this.disposed) return;
    this.active = this.pending;
    this.pending = null;
    this.timer = setTimeout(() => {
      this.stats.timeouts++;
      this.dispose();
    }, this.deadlineMs);
    try {
      this.workerRoundTripStartedAt = performance.now();
      this.worker!.postMessage(this.active.request);
    } catch {
      this.dispose();
    }
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.abort.abort();
    clearTimeout(this.timer);
    this.worker?.terminate();
    this.worker = null;
    this.workerRoundTripStartedAt = null;
    this.release?.();
    this.release = null;
    this.active?.resolve(null);
    this.pending?.resolve(null);
    this.active = this.pending = null;
    this.stats.retainedBytes = 0;
  }
}
