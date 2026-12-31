import { describe, expect, it } from "vitest";
import { emptyPose } from "./animation-core";
import {
  lerpAngleShortest,
  lerpPoseInto,
  shouldResetDistantPose,
} from "./distant-pose-interpolation";

describe("distant-pose-interpolation", () => {
  it("interpolates poses into an existing buffer without allocating and wraps yaw across +-pi", () => {
    const from = emptyPose();
    const to = emptyPose();
    const out = emptyPose();
    from.legLPitch = -0.4;
    to.legLPitch = 0.6;
    from.kneeR = 0.2;
    to.kneeR = 1.0;

    const result = lerpPoseInto(from, to, 0.25, out);
    expect(result).toBe(out);
    expect(out.legLPitch).toBeCloseTo(-0.15, 5);
    expect(out.kneeR).toBeCloseTo(0.4, 5);

    const wrapped = lerpAngleShortest(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    expect(Math.abs(Math.abs(wrapped) - Math.PI)).toBeLessThan(0.01);
  });

  it("resets history on hidden return, player change, teleport, or replay seek", () => {
    const base = {
      valid: true,
      playerId: "p7",
      rootX: 10,
      rootZ: 5,
      simTime: 120,
      wasHidden: false,
    };
    expect(
      shouldResetDistantPose(base, { playerId: "p7", rootX: 10.2, rootZ: 5.1, simTime: 120.03 }),
    ).toBe(false);
    expect(
      shouldResetDistantPose(
        { ...base, wasHidden: true },
        { playerId: "p7", rootX: 10.2, rootZ: 5.1, simTime: 120.03 },
      ),
    ).toBe(true);
    expect(
      shouldResetDistantPose(base, { playerId: "p11", rootX: 10.2, rootZ: 5.1, simTime: 120.03 }),
    ).toBe(true);
    expect(
      shouldResetDistantPose(base, { playerId: "p7", rootX: 25, rootZ: 5.1, simTime: 120.03 }),
    ).toBe(true);
    expect(
      shouldResetDistantPose(base, { playerId: "p7", rootX: 10.2, rootZ: 5.1, simTime: 80 }),
    ).toBe(true);
    expect(
      shouldResetDistantPose(base, { playerId: "p7", rootX: 10.2, rootZ: 5.1, simTime: 140 }),
    ).toBe(true);
  });
});
