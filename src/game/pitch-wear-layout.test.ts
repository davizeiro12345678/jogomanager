import { expect, it } from "vitest";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { PITCH_WEAR_ZONES, pitchWearPixels } from "./pitch-wear-layout";

it("places wear in physical pitch space shared by the opaque and overlay paths", () => {
  const length = (FIELD_X + 5) * 2;
  const width = (FIELD_Z + 5) * 2;
  const p = (x: number, z: number) => pitchWearPixels(x, z, length * 12, width * 12, length, width);
  expect(p(0, 0)).toEqual([length * 6, width * 6]);
  expect(p(FIELD_X, FIELD_Z)[0]).toBeCloseTo(length * 12 - 60);
  expect(p(FIELD_X, FIELD_Z)[1]).toBeCloseTo(width * 12 - 60);
  expect(p(1, 0)[0] - p(0, 0)[0]).toBeCloseTo(p(0, 1)[1] - p(0, 0)[1]);
});

it("concentrates soil in both goalmouths while preserving the clean midfield", () => {
  for (const side of [-1, 1]) {
    expect(
      PITCH_WEAR_ZONES.some(
        (zone) => side * zone.x > FIELD_X - 3 && Math.abs(zone.z) < 1 && zone.soil > 0.6,
      ),
    ).toBe(true);
  }
  expect(PITCH_WEAR_ZONES.find((zone) => zone.x === 0)?.soil).toBeLessThan(0.3);
});
