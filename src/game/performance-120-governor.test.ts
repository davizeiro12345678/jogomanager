import { describe, expect, it } from "vitest";
import { Performance120Governor } from "./performance-120-governor";

function feedWindow(
  gov: Performance120Governor,
  frameMs: number,
  gpuMs?: number,
  durationSec = 1.55,
) {
  const dt = frameMs / 1000;
  const steps = Math.ceil(durationSec / dt);
  let state = gov.state();
  for (let i = 0; i < steps; i++) {
    state = gov.sample(dt, gpuMs);
  }
  return state;
}

describe("Performance120Governor", () => {
  it("steps down after 2 slow 1.5s windows with 3s cooldown and respects 80% 3D floor", () => {
    const gov = new Performance120Governor();
    expect(gov.state().scale3d).toBe(1.0);

    // Clear initial 0.75s cooldown
    feedWindow(gov, 7.0, 4.5, 1.6);

    // 1st slow window (< 120 FPS) -> no step down yet
    let s = feedWindow(gov, 10.0, 8.0);
    expect(s.stage).toBe(0);

    // 2nd slow window -> steps to stage 1 (bloom/particles relief)
    s = feedWindow(gov, 10.0, 8.0);
    expect(s.stage).toBe(1);
    expect(s.scale3d).toBe(1.0);

    // Advance past 3s cooldown, feed 2 more slow windows -> steps to 95%
    feedWindow(gov, 10.0, 8.0, 3.2);
    feedWindow(gov, 10.0, 8.0);
    s = feedWindow(gov, 10.0, 8.0);
    expect(s.stage).toBe(2);
    expect(s.scale3d).toBe(0.95);

    // Drive down through all stages and confirm 80% floor is never breached
    for (let i = 0; i < 16; i++) {
      s = feedWindow(gov, 11.0, 8.5, 2.0);
    }
    expect(s.scale3d).toBe(0.8);
    expect(s.atFloor).toBe(true);
  });

  it("recovers after 6 consecutive healthy windows with 12s cooldown", () => {
    const gov = new Performance120Governor();
    gov.stage = 2;
    expect(gov.state().scale3d).toBe(0.95);

    // Clear initial cooldown + 6 healthy windows (< 7.2ms, >= 122 FPS)
    feedWindow(gov, 6.5, 4.0, 1.6);
    for (let i = 0; i < 4; i++) {
      expect(feedWindow(gov, 6.5, 4.0).stage).toBe(2);
    }
    const recovered = feedWindow(gov, 6.5, 4.0);
    expect(recovered.stage).toBe(1);
    expect(recovered.scale3d).toBe(1.0);
  });

  it("flags 60 Hz display limit without lowering 3D scale unnecessarily", () => {
    const gov = new Performance120Governor();
    feedWindow(gov, 16.6, 4.0, 1.6);
    feedWindow(gov, 16.6, 4.0, 1.6);
    const state = feedWindow(gov, 16.6, 4.0, 1.6);
    expect(state.displayLimited).toBe(true);
    expect(state.displayHz).toBe(60);
  });

  it.each([
    [75, 8],
    [90, 6],
    [100, 6],
    [75, undefined],
    [100, undefined],
  ])("keeps full resolution for a whole match on a %i Hz display (GPU %s ms)", (hz, gpu) => {
    const gov = new Performance120Governor();
    let state = gov.state();
    for (let i = 0; i < 60; i++) state = feedWindow(gov, 1000 / hz, gpu);
    expect(state).toMatchObject({ displayHz: hz, displayLimited: true, scale3d: 1, stage: 0 });
  });

  it("does not mistake a missed frame on a 144 Hz display for a slower screen", () => {
    const gov = new Performance120Governor();
    let state = gov.state();
    for (let i = 0; i < 12; i++) state = feedWindow(gov, 2000 / 144, 11.5);
    expect(state.displayHz).toBeNull();
    expect(state.stage).toBeGreaterThan(0);
  });
});
