import { expect, it } from "vitest";
import { crowdSeatVariation } from "./stadium-visual-calibration";
import { stadiumCrowdSeatPosition } from "./crowd-seat-position";

it("retains deterministic home/away row spacing while breaking ruler-straight rows", () => {
  const long: number[] = [],
    end: number[] = [];
  for (let row = 0; row < 8; row++) {
    for (let seat = 0; seat < 64; seat++) {
      const variation = crowdSeatVariation(seat, row, seat % 2 ? 1 : -1, 0);
      const base = { x: seat * 0.35, y: 2.8 + row * 1.45, z: 42 };
      const first = stadiumCrowdSeatPosition(base.x, base.y, base.z, variation, "x");
      const second = stadiumCrowdSeatPosition(base.x, base.y, base.z, variation, "x");
      expect(first.toArray()).toEqual(second.toArray());
      expect(Math.abs(first.x - base.x)).toBeLessThanOrEqual(0.121);
      expect(Math.abs(first.y - base.y)).toBeLessThanOrEqual(0.091);
      expect(Math.abs(first.z - base.z)).toBeLessThanOrEqual(0.101);
      long.push(first.y);
      const behind = stadiumCrowdSeatPosition(61, base.y, seat * 0.34, variation, "z");
      expect(Math.abs(behind.x - 61)).toBeLessThanOrEqual(0.101);
      expect(Math.abs(behind.z - seat * 0.34)).toBeLessThanOrEqual(0.121);
      end.push(behind.y);
    }
  }
  expect(new Set(long.map((value) => value.toFixed(5))).size).toBeGreaterThan(480);
  expect(new Set(end.map((value) => value.toFixed(5))).size).toBeGreaterThan(480);
});
