import { describe, expect, it } from "vitest";
import { visualMotionFor } from "./visual-motion";
import { gaitCadence } from "./gait-kinematics";
describe("athlete inertia", () => {
  it("keeps the exhausted cadence clock identical across LODs and frame rates", () => {
    const player = Object.freeze({ id: "tired", x: 0, z: 0, vx: 0, vz: 5.5, stamina: 10 });
    const ball = { x: 0, z: 10 };
    const run = (fps: number) => {
      const owner = {};
      const start = visualMotionFor(owner, player, ball, 12, 0.86, 0).phase;
      for (let frame = 1; frame <= fps; frame++) {
        const motion = visualMotionFor(owner, player, ball, 12, 0.86, frame / fps);
        expect(visualMotionFor(owner, player, ball, 12, 0.86, frame / fps)).toBe(motion);
      }
      const final = visualMotionFor(owner, player, ball, 12, 0.86, 1).phase;
      expect(final).toBeCloseTo(
        (start + gaitCadence(5.5, 0.86, 10) * Math.PI * 2) % (Math.PI * 2),
        6,
      );
      return final;
    };
    expect(run(30)).toBeCloseTo(run(120), 6);
  });
  it("bounds a sprint half-turn while preserving the input snapshot", () => {
    const owner = {};
    const first = Object.freeze({ id: "runner", x: 0, z: 0, vx: 0, vz: 8 });
    const ball = { x: 0, z: 10 };
    visualMotionFor(owner, first, ball, 12, 0.86, 0);
    const reverse = Object.freeze({ ...first, vz: -8 });
    const next = visualMotionFor(owner, reverse, ball, 12, 0.86, 1 / 60);
    expect(Math.abs(next.yaw)).toBeLessThanOrEqual(14 / (1 + 8 * 0.22) / 60 + 1e-9);
    expect(reverse.vz).toBe(-8);
    expect(visualMotionFor(owner, reverse, ball, 12, 0.86, 1 / 60)).toBe(next);
  });
  it("resets presentation inertia after seeking backwards", () => {
    const owner = {};
    const player = { id: "runner", x: 0, z: 0, vx: 5, vz: 0 };
    visualMotionFor(owner, player, { x: 10, z: 0 }, 1, 0.86, 10);
    const reset = visualMotionFor(owner, { ...player, vx: 0, vz: 5 }, { x: 10, z: 0 }, 1, 0.86, 0);
    expect(reset.yaw).toBe(0);
    expect(reset.turnRate).toBe(0);
  });
});

it("does not poison the shared animation pose when a frame clock or velocity is non-finite", () => {
  const owner = {};
  const p = { id: "recovered", x: 0, z: 0, vx: 2, vz: 4 };
  const ball = { x: 4, z: 3 };
  const prior = { ...visualMotionFor(owner, p, ball, 12, 0.86, 1) };
  const badClock = visualMotionFor(owner, p, ball, 12, 0.86, NaN);
  expect(badClock).toEqual(prior);
  const badVelocity = visualMotionFor(owner, { ...p, vx: Infinity }, ball, 12, 0.86, 1.1);
  expect(Object.values(badVelocity).every(Number.isFinite)).toBe(true);
  const recovered = visualMotionFor(owner, p, ball, 12, 0.86, 1.2);
  expect(Object.values(recovered).every(Number.isFinite)).toBe(true);
});

it("initializes a finite pose before the first valid snapshot arrives", () => {
  const motion = visualMotionFor(
    {},
    { id: "first", x: NaN, z: 0, vx: NaN, vz: 0 },
    { x: Infinity, z: 0 },
    12,
    0.86,
    NaN,
  );
  expect(Object.values(motion).every(Number.isFinite)).toBe(true);
});

describe("leaning into a turn", () => {
  const widest = (speed: number, turnsPerSecond: number) => {
    const owner = {};
    let lean = 0;
    for (let frame = 0; frame <= 90; frame++) {
      const heading = (frame / 60) * turnsPerSecond * Math.PI * 2;
      const player = {
        id: "pivot",
        x: 0,
        z: 0,
        vx: Math.sin(heading) * speed,
        vz: Math.cos(heading) * speed,
      };
      const motion = visualMotionFor(owner, player, { x: 0, z: 5 }, 3, 0.86, frame / 60);
      lean = Math.max(lean, Math.abs(motion.leanZ));
    }
    return lean;
  };

  it("keeps an athlete upright when the body only pivots around the ball", () => {
    for (const speed of [0, 0.6, 1, 1.5]) expect(widest(speed, 1)).toBeLessThan(0.03);
  });

  it("still banks through a curve at running speed", () => {
    expect(widest(7, 0.25)).toBeGreaterThan(0.18);
    expect(widest(4.5, 0.25)).toBeGreaterThan(0.18);
  });
});
