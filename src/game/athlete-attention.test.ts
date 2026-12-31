import { describe, expect, it } from "vitest";

import { emptyPose } from "./animation-core";
import { applyBallAttention } from "./athlete-posture";
import { lookFor, proportionsFor } from "./player-model";

const P = proportionsFor(lookFor("attention", "MF"));
const look = (dx: number, dz: number, facingYaw: number, height = 0.11) => {
  const pose = emptyPose();
  const result = applyBallAttention(pose, P, dx, dz, height, facingYaw);
  return { pose, ...result };
};

describe("ball attention shared by instanced and detailed athletes", () => {
  it("turns the head to the side the ball is on", () => {
    expect(look(10, 0, 0).pose.headYaw).toBeGreaterThan(0.6);
    expect(look(-10, 0, 0).pose.headYaw).toBeLessThan(-0.6);
    expect(look(0, 10, 0).pose.headYaw).toBeCloseTo(0, 6);
  });
  it("takes the short way round when the heading crosses the wrap", () => {
    // Facing 170 degrees with the ball at -170: 20 degrees to turn, not 340.
    const degrees = Math.PI / 180;
    const ball = -170 * degrees;
    const { gaze } = look(Math.sin(ball) * 8, Math.cos(ball) * 8, 170 * degrees);
    expect(gaze).toBeCloseTo(20 * degrees, 6);
    expect(look(0, 8, Math.PI * 6).gaze).toBeCloseTo(0, 6);
  });
  it("stays within the neck range and lifts the eyes to an aerial ball", () => {
    for (let angle = -3.1; angle <= 3.1; angle += 0.31) {
      const { pose } = look(Math.sin(angle) * 5, Math.cos(angle) * 5, 0);
      expect(Math.abs(pose.headYaw)).toBeLessThanOrEqual(0.9 * 0.75 + 1e-9);
      expect(pose.chest).toBeGreaterThanOrEqual(0);
      expect(pose.chest).toBeLessThanOrEqual(0.12);
    }
    expect(look(0, 4, 0, 5).pose.headPitch).toBeLessThan(0);
    expect(look(0, 4, 0, 0.11).pose.headPitch).toBeGreaterThan(0);
  });
});
