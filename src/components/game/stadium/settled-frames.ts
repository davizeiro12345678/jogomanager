/** Longer than this between two frames is a stop the eye sees. */
const STOP_MS = 90;
/** Frames in a row at pace: the driver takes in three before it can hold one up. */
const AT_PACE = 6;
/** Slow or not, nobody waits longer than this for a match that is already drawn. */
const LONGEST_MS = 900;

/**
 * Calls back once the picture moves at its own pace. A shared video chip takes a
 * quarter of a second to swallow the first picture and shows nothing meanwhile:
 * the match is uncovered after that. Its clock already runs under the cover, which
 * is why the wait is short and has an end. Returns the cancel.
 */
export function whenFramesSettle(done: () => void): () => void {
  let steady = 0;
  let first = 0;
  let last = 0;
  let request = requestAnimationFrame(function frame(now) {
    if (last) steady = now - last > STOP_MS ? 0 : steady + 1;
    else first = now;
    last = now;
    if (steady >= AT_PACE || now - first >= LONGEST_MS) done();
    else request = requestAnimationFrame(frame);
  });
  return () => cancelAnimationFrame(request);
}
