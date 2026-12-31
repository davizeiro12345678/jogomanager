import { describe, expect, it } from "vitest";
import { emptyPose } from "@/game/animation";
import { solveGroundContact, soleHeightFor, type GroundContactInput } from "@/game/ground-contact";
import { locomotionSupport, refineAthleticMechanics } from "./player-athletic-mechanics";

const motion = {
  speed: 2.6,
  phase: 1,
  forward: 2.6,
  lateral: 0,
  turnRate: 0,
  accelerationLean: 0,
};

describe("athletic locomotion presentation", () => {
  it("lowers and widens a defensive shuffle without altering an authored action", () => {
    const a = emptyPose();
    const b = emptyPose();
    refineAthleticMechanics(a, { ...motion, forward: 0, lateral: -2.6 }, 1, true);
    refineAthleticMechanics(b, { ...motion, forward: 0, lateral: -2.6 }, 0, true);
    expect(a.hipY).toBeLessThan(-0.03);
    expect(a.kneeL).toBeLessThan(-0.25);
    expect(a.kneeR).toBeLessThan(-0.25);
    expect(a.legLRoll).toBeGreaterThan(0.1);
    expect(a.legRRoll).toBeLessThan(-0.1);
    expect(a.armLRoll).toBeGreaterThan(0.2);
    expect(b).toEqual(emptyPose());
  });

  it("separates deceleration from propulsion and keeps turns mirrored", () => {
    const brake = emptyPose();
    const sprint = emptyPose();
    refineAthleticMechanics(
      brake,
      { ...motion, accelerationLean: -0.085, turnRate: -3.5 },
      1,
      false,
    );
    refineAthleticMechanics(sprint, { ...motion, accelerationLean: 0.1, turnRate: 3.5 }, 1, false);
    expect(brake.hipPitch).toBeLessThan(-0.12);
    expect(brake.armLPitch).toBeLessThan(-0.2);
    expect(sprint.spine).toBeGreaterThan(0.13);
    expect(sprint.headPitch).toBeLessThan(0);
    expect(brake.armLRoll).toBeGreaterThan(-brake.armRRoll);
    expect(-sprint.armRRoll).toBeGreaterThan(sprint.armLRoll);
  });

  it("preserves a swing foot and has only brief airborne sprint phases", () => {
    const phase = (u: number) => u * Math.PI * 2;
    const stance = locomotionSupport(phase(0.13), 8, 1)!;
    expect(stance).toEqual({ left: 1, right: 0, flight: 0 });
    const flight = locomotionSupport(phase(0.38), 8, 1)!;
    expect(flight).toEqual({ left: 0, right: 0, flight: 1 });
    expect(locomotionSupport(phase(0.88), 8, 1)).toEqual(flight);
    for (let i = 0; i <= 20; i++)
      expect(locomotionSupport(phase(i / 20), 1.6, 0.85)?.flight).toBe(0);
    expect(locomotionSupport(NaN, 8, 1)).toBeUndefined();
    expect(locomotionSupport(0, 8, 0)).toBeUndefined();
  });

  it("keeps collision-safe soles while suppressing swing-foot flattening", () => {
    const base = emptyPose();
    base.ankleL = 0.23;
    base.ankleR = 0.24;
    const input: GroundContactInput = {
      P: { hipY: 1.005, thigh: 0.45, shin: 0.43, hipH: 0.13 },
      pose: base,
      hipShiftX: 0,
      leanX: 0,
      leanZ: 0,
      airborne: 0,
      previousRootY: 0,
      dt: 1,
    };
    const stance = solveGroundContact({ ...input, gaitSupport: { left: 1, right: 0, flight: 0 } });
    const air = solveGroundContact({ ...input, gaitSupport: { left: 0, right: 0, flight: 1 } });
    expect(Math.abs(stance.ankleRFix)).toBe(0);
    expect(air.contactL + air.contactR).toBe(0);
    expect(stance.rootY + soleHeightFor(input, true, stance.ankleLFix).y).toBeGreaterThanOrEqual(
      0.007,
    );
    expect(air.rootY + soleHeightFor(input, false).y).toBeGreaterThanOrEqual(0.007);
    expect(air.rootY - stance.rootY).toBeLessThanOrEqual(0.036);
  });
});
