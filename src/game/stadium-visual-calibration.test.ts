import { describe, expect, it } from "vitest";
import { crowdSeatVariation, broadcastFraming, turfOptics } from "./stadium-visual-calibration";
describe("stadium visual calibration", () => {
  it("decorrelates seat rows and opposite stands without changing deterministic identity", () => {
    const row = Array.from({ length: 64 }, (_, i) => crowdSeatVariation(i, 2, 1, 0));
    expect(row).toEqual(Array.from({ length: 64 }, (_, i) => crowdSeatVariation(i, 2, 1, 0)));
    expect(row.filter((v, i) => i >= 9 && v.shirt === row[i - 9]!.shirt)).toHaveLength(0);
    expect(
      row.filter((v, i) => v.shirt !== crowdSeatVariation(i, 2, -1, 0).shirt).length,
    ).toBeGreaterThan(55);
    expect(new Set(row.map((v) => v.skin)).size).toBeGreaterThan(4);
  });
  it("keeps the ball in view and progressively closes in without a discontinuous FOV", () => {
    const middle = broadcastFraming(0, 0, 0, 0);
    const attack = broadcastFraming(45, 16, 1, 0);
    expect(middle.py).toBeLessThan(44);
    expect(attack.fov).toBeLessThan(middle.fov);
    expect(attack.lx).toBeGreaterThan(0);
    expect(attack.lx).toBeLessThanOrEqual(45);
    expect(
      Math.abs(broadcastFraming(45, 16, 0.51, 0).fov - broadcastFraming(45, 16, 0.5, 0).fov),
    ).toBeLessThan(0.2);
  });
  it("uses bounded optical responses and preserves wet/dry distinction", () => {
    const dry = turfOptics(0),
      wet = turfOptics(1);
    expect(dry.environment).toBeLessThan(0.32);
    expect(wet.environment).toBeGreaterThan(dry.environment);
    expect(dry.roughness).toBeGreaterThan(wet.roughness);
    expect(turfOptics(NaN)).toEqual(dry);
  });
});
