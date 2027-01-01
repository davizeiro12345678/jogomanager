import { afterEach, expect, it, vi } from "vitest";
import { whenFramesSettle } from "./settled-frames";

/** Runs the browser clock through these gaps between frames, in milliseconds. */
function play(gaps: readonly number[], cancelAfter = Infinity) {
  let next: FrameRequestCallback | null = null;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    next = callback;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => (next = null));
  const start = 1000;
  let now = start;
  let doneAt = -1;
  const cancel = whenFramesSettle(() => (doneAt = now - start));
  [0, ...gaps].forEach((gap, index) => {
    now += gap;
    if (index === cancelAfter) cancel();
    const frame = next;
    next = null;
    frame?.(now);
  });
  return { doneAt, asksForMore: next !== null };
}
afterEach(() => vi.unstubAllGlobals());

it("uncovers the match after the stop of the first picture, not before it", () => {
  // Three quick frames, then the driver holds everything for a quarter of a second.
  const { doneAt, asksForMore } = play([16, 16, 16, 240, ...Array(12).fill(16)]);
  expect(doneAt).toBe(3 * 16 + 240 + 6 * 16);
  expect(asksForMore).toBe(false);
});

it("loses a tenth of a second where nothing stops", () => {
  expect(play(Array(20).fill(16)).doneAt).toBe(96);
});

it("does not keep a slow phone waiting", () => {
  const { doneAt } = play(Array(40).fill(120));
  expect(doneAt).toBeGreaterThanOrEqual(900);
  expect(doneAt).toBeLessThan(1100);
});

it("says nothing after the match is gone", () => {
  expect(play(Array(20).fill(16), 3)).toEqual({ doneAt: -1, asksForMore: false });
});
