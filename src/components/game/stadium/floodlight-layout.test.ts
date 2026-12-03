import { describe, expect, it } from "vitest";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { FLOODLIGHT_RACK_HEIGHT, FLOODLIGHTS, floodlightsOn } from "./floodlight-layout";

describe("stadium floodlights", () => {
  it("lights the pitch at dusk and night", () => {
    expect(floodlightsOn("dia")).toBe(false);
    expect(floodlightsOn("entardecer")).toBe(true);
    expect(floodlightsOn("noite")).toBe(true);
  });

  it("starts each beam just in front of its rack and aims at its half of the pitch", () => {
    expect(new Set(FLOODLIGHTS.map(({ x, z }) => `${x},${z}`)).size).toBe(4);
    for (const { x, z, yaw, aperture, target } of FLOODLIGHTS) {
      const [lampX, lampY, lampZ] = aperture;
      expect(lampY).toBe(FLOODLIGHT_RACK_HEIGHT);
      expect(Math.hypot(lampX - x, lampZ - z)).toBeCloseTo(0.65);
      expect((lampX - x) * Math.sin(yaw) + (lampZ - z) * Math.cos(yaw)).toBeCloseTo(0.65);
      expect(Math.hypot(lampX, lampZ)).toBeLessThan(Math.hypot(x, z));
      expect(Math.abs(target[0])).toBeLessThan(FIELD_X);
      expect(target[1]).toBe(0);
      expect(Math.abs(target[2])).toBeLessThan(FIELD_Z);
      expect(Math.sign(target[0])).toBe(Math.sign(x));
      expect(Math.sign(target[2])).toBe(Math.sign(z));
    }
  });
});
