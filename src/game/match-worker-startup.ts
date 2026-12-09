export const MATCH_WORKER_STARTUP_NAME = "stadium-live-match-startup";

type StartupStage =
  | "quick-entry-requested"
  | "quick-page-ready"
  | "quick-world-ready"
  | "quick-style-ready"
  | "quick-style-failed"
  | "quick-entry-ready"
  | "client-bootstrap-start"
  | "client-bootstrap-finished"
  | "client-worker-create"
  | "client-start-dispatched"
  | "client-ready-received"
  | "client-timeout"
  | "receiver-ready"
  | "start-admitted"
  | "start-dequeued"
  | "sim-import-start"
  | "sim-imported"
  | "sim-constructed"
  | "execution-start"
  | "execution-ready"
  | "first-snapshot-published"
  | "ready-posted";

export function isMatchWorkerStartupRequested(search: string | undefined): boolean {
  return Boolean(search) && new URLSearchParams(search).get("matchWorkerStartup") === "1";
}

/** Local User Timing only. Capture blink.user_timing to retain marks if a Worker is terminated. */
export function markMatchWorkerStartup(enabled: boolean, stage: StartupStage): void {
  if (enabled) globalThis.performance?.mark?.(`pfm-match-worker-startup:${stage}`);
}
