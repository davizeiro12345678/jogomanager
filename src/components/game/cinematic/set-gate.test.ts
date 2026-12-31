import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { createSetGate, SET_WAIT_MS } from "./set-gate";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("opens when the set arrives and leaves no timer behind", async () => {
  const gate = createSetGate();
  const opened = vi.fn();
  void gate.settled.then(opened);
  await vi.advanceTimersByTimeAsync(SET_WAIT_MS - 1);
  expect(opened).not.toHaveBeenCalled();
  gate.open();
  await vi.advanceTimersByTimeAsync(0);
  expect(opened).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it("opens by itself when the set never arrives", async () => {
  const gate = createSetGate();
  await vi.advanceTimersByTimeAsync(SET_WAIT_MS);
  await expect(gate.settled).resolves.toBeUndefined();
});
