import { describe, expect, it, vi } from "vitest";
import { goalFrameStrike, loggedFrameStrike, NetDynamics, rearNetImpact } from "./net-dynamics";
import { BallResponse } from "./ball-response";

describe("tied goal cloth", () => {
  it("responds more strongly to powerful shots and dissipates the impact", () => {
    const slow = new NetDynamics(28, 16),
      fast = new NetDynamics(28, 16);
    slow.impact(0.5, 0.5, 5);
    fast.impact(0.5, 0.5, 30);
    slow.step(1 / 30, 0, 0);
    fast.step(1 / 30, 0, 0);
    expect(Math.max(...fast.displacement)).toBeGreaterThan(Math.max(...slow.displacement) * 3);
    const peak = Math.max(...fast.displacement);
    for (let i = 0; i < 600; i++) fast.step(1 / 120, i / 120, 0);
    expect(Math.max(...fast.displacement.map(Math.abs))).toBeLessThan(peak * 0.03);
  });
  it("keeps ties fixed, even under repeated hard impacts and gusts", () => {
    const net = new NetDynamics(28, 16);
    for (let step = 0; step < 600; step++) {
      if (step % 30 === 0) net.impact(0.5, 0.6, 40);
      net.step(1 / 60, step / 60, 1);
      expect(net.displacement.every(Number.isFinite)).toBe(true);
    }
    for (let x = 0; x <= net.cols; x++) {
      expect(net.displacement[x]).toBe(0);
      expect(net.displacement[net.rows * (net.cols + 1) + x]).toBe(0);
    }
    for (let y = 0; y <= net.rows; y++) {
      expect(net.displacement[y * (net.cols + 1)]).toBe(0);
      expect(net.displacement[y * (net.cols + 1) + net.cols]).toBe(0);
    }
  });
  it("has the same impact propagation at 30 Hz and 120 Hz", () => {
    const a = new NetDynamics(18, 10),
      b = new NetDynamics(18, 10);
    a.impact(0.6, 0.4, 24);
    b.impact(0.6, 0.4, 24);
    for (let i = 0; i < 30; i++) a.step(1 / 30, 0, 0);
    for (let i = 0; i < 120; i++) b.step(1 / 120, 0, 0);
    expect(a.displacement).toEqual(b.displacement);
  });
  it("detects swept contact in both goals with mirrored UVs", () => {
    for (const side of [-1, 1]) {
      const before = { x: side * 53.5, z: 1, height: 1, vx: side * 30, vz: 0 };
      const ball = { ...before, x: side * 54.8 };
      const impact = rearNetImpact(before, ball, side, 52.5);
      expect(impact?.u).toBeCloseTo(0.5 - side / 7.32);
      expect(impact?.speed).toBeCloseTo(30);
      expect(rearNetImpact(ball, ball, side, 52.5)).toBeNull();
      expect(rearNetImpact(before, { ...ball, height: 5 }, side, 52.5)).toBeNull();
      expect(rearNetImpact(before, { ...ball, x: side * 70 }, side, 52.5)).toBeNull();
    }
  });
});

describe("net cloth wind invariance", () => {
  it("produces equivalent wind motion at 30 and 120 render frames per second", () => {
    const coarse = new NetDynamics(18, 10, true);
    const fine = new NetDynamics(18, 10, true);
    coarse.impact(0.37, 0.44, 22);
    fine.impact(0.37, 0.44, 22);
    for (let frame = 0; frame < 150; frame++) coarse.step(1 / 30, (frame + 1) / 30, 0.9);
    for (let frame = 0; frame < 600; frame++) fine.step(1 / 120, (frame + 1) / 120, 0.9);
    let maxDifference = 0;
    for (let index = 0; index < coarse.displacement.length; index++)
      maxDifference = Math.max(
        maxDifference,
        Math.abs(coarse.displacement[index]! - fine.displacement[index]!),
      );
    expect(maxDifference).toBeLessThan(0.00001);
  });
});

describe("net wind performance safeguards", () => {
  it("evaluates the time-dependent trigonometric phase once per update, not once per vertex", () => {
    const net = new NetDynamics(28, 16);
    const sin = vi.spyOn(Math, "sin");
    const cos = vi.spyOn(Math, "cos");
    try {
      net.impact(0.5, 0.5, 25);
      net.step(1 / 60, 1.8, 0.4);
      expect(sin.mock.calls.length).toBeLessThanOrEqual(2);
      expect(cos.mock.calls.length).toBeLessThanOrEqual(2);
      // Cloth still moves in nonzero wind, with both fixed edge rows anchored.
      expect(net.displacement.some((value) => value !== 0)).toBe(true);
      expect(net.displacement[0]).toBe(0);
      expect(net.displacement[net.cols]).toBe(0);
    } finally {
      sin.mockRestore();
      cos.mockRestore();
    }
  });
});

describe("football shell response", () => {
  it("stays spherical during motion without an impact", () => {
    const ball = new BallResponse();
    expect(ball.step(1 / 30)).toEqual({ axial: 1, radial: 1 });
  });
  it("briefly compresses with volume preserved and returns to rest", () => {
    const ball = new BallResponse();
    ball.impact(30);
    const compressed = ball.step(1 / 60);
    expect(compressed.axial).toBeLessThan(1);
    expect(compressed.axial).toBeGreaterThanOrEqual(0.915);
    expect(compressed.axial * compressed.radial ** 2).toBeCloseTo(1, 8);
    for (let i = 0; i < 120; i++) ball.step(1 / 60);
    expect(ball.compression).toBeLessThan(1e-6);
  });
});

describe("goal frame strike", () => {
  it("follows the match log once, and only at the end that was hit", () => {
    const log = [
      { type: "post", side: "home" },
      { type: "shot", side: "away" },
    ];
    expect(loggedFrameStrike(log, 12, 10, 1)).toBe(log[0]);
    expect(loggedFrameStrike(log, 12, 10, -1)).toBeUndefined();
    expect(loggedFrameStrike(log, 12, 11, 1)).toBeUndefined();
    expect(loggedFrameStrike(log, 12, 12, 1)).toBeUndefined();
  });

  const ball = { x: 52.3, z: 3.5, height: 1, vx: 26, vz: 0 };

  it("shakes on a rebound off the post or the bar at either end", () => {
    for (const side of [-1, 1]) {
      const before = { ...ball, x: side * 52.1, vx: side * 26 };
      const post = { ...before, x: side * 52.2, vx: side * -14, vz: -6 };
      expect(goalFrameStrike(before, post, side, 52.5)).toBe(1);
      const bar = { ...post, z: 0.4, height: 2.5, vx: side * 9, vz: 0 };
      expect(goalFrameStrike(before, bar, side, 52.5)).toBeGreaterThan(0.5);
      expect(goalFrameStrike(before, post, -side, 52.5)).toBe(0);
    }
  });

  it("stays still for a near miss, a clean goal, a net catch and a tap-in", () => {
    expect(goalFrameStrike(ball, { ...ball, x: 52.7, vx: 25.4 }, 1, 52.5)).toBe(0);
    expect(goalFrameStrike(ball, { ...ball, x: 54.2, vx: -1.2 }, 1, 52.5)).toBe(0);
    expect(goalFrameStrike({ ...ball, vx: 3 }, { ...ball, vx: 24 }, 1, 52.5)).toBe(0);
    expect(goalFrameStrike(ball, { ...ball, z: 0, height: 0.5, vx: -9 }, 1, 52.5)).toBe(0);
  });
});
