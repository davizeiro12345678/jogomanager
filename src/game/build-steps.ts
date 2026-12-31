/**
 * A long main-thread build split at safe points.
 *
 * A detailed athlete takes about 100 ms to construct. Running that inside one
 * task froze the match for several frames whenever the camera promoted a new
 * player. The builder yields between body parts instead, so the same code can
 * run at once (tests, studio) or a few milliseconds per frame (live match).
 */
export type BuildSteps<T> = Generator<undefined, T, undefined>;

/** Run every remaining step now. */
export function finishBuild<T>(steps: BuildSteps<T>): T {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}
