import { describe, expect, it } from "vitest";
import { advanceRestartCameraCut } from "./restart-camera-cut";

describe("stadium dead-ball camera coverage", () => {
  it.each(["broadcast", "director"] as const)("cuts once in %s, then returns control", (mode) => {
    const state = { restartSignal: 0, restartHold: 0 };
    expect(advanceRestartCameraCut(state, 1, mode, 0, 1 / 60)).toBe(true);
    expect(state.restartHold).toBe(0.45);
    expect(advanceRestartCameraCut(state, 1, mode, 0, 1 / 60)).toBe(false);
    expect(state.restartHold).toBeGreaterThan(0);
    expect(advanceRestartCameraCut(state, 1, mode, 0, 0.5)).toBe(false);
    expect(state.restartHold).toBe(0);
  });

  it("consumes a cut signal without interrupting manually selected or goal cameras", () => {
    const state = { restartSignal: 0, restartHold: 0 };
    expect(advanceRestartCameraCut(state, 1, "player", 0, 1 / 60)).toBe(false);
    expect(advanceRestartCameraCut(state, 1, "broadcast", 0, 1 / 60)).toBe(false);
    expect(advanceRestartCameraCut(state, 2, "director", 0.4, 1 / 60)).toBe(false);
    expect(advanceRestartCameraCut(state, 2, "director", 0, 1 / 60)).toBe(false);
    expect(state.restartHold).toBe(0);
  });
});
