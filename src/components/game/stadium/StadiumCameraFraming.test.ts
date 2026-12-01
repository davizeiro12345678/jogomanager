import { describe, expect, it } from "vitest";
import { broadcastFraming } from "@/game/stadium-visual-calibration";
import { FIELD_Z } from "@/game/sim-rules";
import { avoidBroadcastRoofOcclusion } from "./StadiumCameraFraming";

describe("mobile broadcast shot roof clearance", () => {
  const original = broadcastFraming(0, 0, 0, 0);

  it("puts portrait TV lens in front of the near grandstand roof", () => {
    const framed = avoidBroadcastRoofOcclusion("wide", original, 390 / 844);
    // The nearest visible roof starts at FIELD_Z + 14.5 in low settings.
    expect(framed.pz).toBeLessThan(FIELD_Z + 14.5);
    expect(framed.pz).toBeCloseTo(FIELD_Z + 8, 5);
    expect(framed.py).toBeGreaterThan(25);
    expect(framed.lz).toBe(original.lz);
  });

  it("preserves desktop, manually chosen camera shots and source object", () => {
    expect(avoidBroadcastRoofOcclusion("wide", original, 1440 / 900)).toBe(original);
    expect(avoidBroadcastRoofOcclusion("skycam", original, 390 / 844)).toBe(original);
    expect(avoidBroadcastRoofOcclusion("wide", original, Number.NaN)).toBe(original);
    expect(original.pz).toBe(68);
  });

  it("interpolates without a visible jump around landscape breakpoints", () => {
    const near = avoidBroadcastRoofOcclusion("wide", original, 0.84);
    const start = avoidBroadcastRoofOcclusion("wide", original, 0.85);
    expect(start).toBe(original);
    expect(near.pz).toBeLessThan(original.pz);
    expect(near.pz).toBeGreaterThan(FIELD_Z + 8);
  });
});
