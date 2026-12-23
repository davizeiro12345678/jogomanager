import type { BuildSteps } from "./build-steps";

type IdleWindow = Pick<IdleDeadline, "didTimeout" | "timeRemaining">;
type Schedule = (run: (window: IdleWindow) => void) => () => void;

/** Idle time first. The timeout keeps a busy match from starving the build. */
const idleSchedule: Schedule = (run) => {
  if (typeof requestIdleCallback === "function") {
    const handle = requestIdleCallback(run, { timeout: 60 });
    return () => cancelIdleCallback(handle);
  }
  const handle = setTimeout(() => run({ didTimeout: true, timeRemaining: () => 0 }), 4);
  return () => clearTimeout(handle);
};

/**
 * Advance a build in idle slices. Each slice runs at least one step and stops
 * once less than `reserveMs` of idle time is left. Returns a cancel function;
 * a cancelled build runs its `finally` blocks and never calls `onDone`.
 */
export function runBuildInSlices<T>(
  steps: BuildSteps<T>,
  onDone: (value: T) => void,
  onError: (error: unknown) => void,
  { reserveMs = 4, schedule = idleSchedule }: { reserveMs?: number; schedule?: Schedule } = {},
): () => void {
  let stopped = false;
  let cancelSlice: () => void = () => undefined;
  const slice = (window: IdleWindow) => {
    if (stopped) return;
    try {
      do {
        const step = steps.next();
        if (step.done) {
          stopped = true;
          onDone(step.value);
          return;
        }
      } while (!window.didTimeout && window.timeRemaining() > reserveMs);
    } catch (error) {
      stopped = true;
      onError(error);
      return;
    }
    cancelSlice = schedule(slice);
  };
  cancelSlice = schedule(slice);
  return () => {
    if (stopped) return;
    stopped = true;
    cancelSlice();
    steps.return(undefined as never);
  };
}

/** Ends a build with `finish`. A build cancelled or broken after the resource
 * exists still owns it, so it is freed here: nobody else will ever see it. */
export function* finishOrDispose<T extends { dispose: () => void }>(
  build: BuildSteps<T>,
  finish: (value: T) => void,
): BuildSteps<T> {
  const value = yield* build;
  let handedOver = false;
  try {
    yield;
    finish(value);
    handedOver = true;
    return value;
  } finally {
    if (!handedOver) value.dispose();
  }
}
