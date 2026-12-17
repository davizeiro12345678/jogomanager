import { describe, expect, it } from "vitest";
import { planGroundPass } from "./v3-pass-trajectory";
import { pitchCondition } from "./ball-climate";
describe("v3 grounded pass planning", () => {
  it.each(["clear", "rain", "heat"] as const)(
    "accounts for the %s rolling drag and reaches the intended point",
    (weather) => {
      const k = pitchCondition(weather).rollDrag;
      const plan = planGroundPass(12, k, 6);
      expect(plan.power).toBeLessThanOrEqual(29);
      expect(plan.reachable).toBe(true);
      expect(plan.power * Math.exp(-k * plan.flight)).toBeCloseTo(6, 6);
      expect((plan.power * -Math.expm1(-k * plan.flight)) / k).toBeCloseTo(12, 6);
    },
  );
  it("identifies a target beyond the bounded kick energy", () => {
    expect(planGroundPass(40, 1.5, 6)).toMatchObject({ reachable: false, power: 29 });
  });
  it("has a finite frictionless limit and handles invalid inputs", () => {
    expect(planGroundPass(12, 0, 6)).toMatchObject({ power: 6, flight: 2, reachable: true });
    expect(planGroundPass(Infinity, 1.5, 6)).toMatchObject({ reachable: false });
  });
});
