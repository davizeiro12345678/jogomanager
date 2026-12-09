import { expect, it, vi } from "vitest";
import { emptyPose } from "./animation-core";
import { solveGroundContact } from "./ground-contact";

it("limits repeated trigonometry for one grounded athlete frame", () => {
  const pose = {
    ...emptyPose(),
    hipPitch: 0.18,
    hipYaw: -0.13,
    hipRoll: 0.16,
    legLPitch: 0.37,
    legRPitch: -0.29,
    kneeL: -0.72,
    kneeR: -0.48,
    ankleL: 0.19,
    ankleR: -0.12,
  };
  const input = {
    P: { hipY: 0.82, thigh: 0.46, shin: 0.48, hipH: 0.18, hipW: 0.3, footH: 0.075, footLen: 0.28 },
    pose,
    hipShiftX: 0.02,
    hipRollOffset: 0.015,
    leanX: 0.08,
    leanZ: -0.06,
    airborne: 0,
    previousRootY: 0.04,
    dt: 1 / 60,
  };
  const originalSin = Math.sin;
  const originalCos = Math.cos;
  let trigCalls = 0;
  const sinSpy = vi.spyOn(Math, "sin").mockImplementation((angle) => {
    trigCalls++;
    return originalSin(angle);
  });
  const cosSpy = vi.spyOn(Math, "cos").mockImplementation((angle) => {
    trigCalls++;
    return originalCos(angle);
  });
  try {
    const contact = solveGroundContact(input);
    expect(Object.values(contact).every(Number.isFinite)).toBe(true);
    // Four sole basis points reuse prepared joint rotations instead of recomputing trig.
    expect(trigCalls).toBeLessThanOrEqual(200);
  } finally {
    sinSpy.mockRestore();
    cosSpy.mockRestore();
  }
});
