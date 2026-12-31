import { expect, it } from "vitest";
import { pitchCornerArc } from "./pitch-markings-layout";

it("paints only the inward quarter-circle at each corner flag", () => {
  for (const xSide of [-1, 1] as const) {
    for (const zSide of [-1, 1] as const) {
      const [start, end] = pitchCornerArc(xSide, zSide);
      expect(end - start).toBeCloseTo(Math.PI / 2);
      for (let i = 1; i < 4; i++) {
        const angle = start + (end - start) * (i / 4);
        expect(xSide * Math.cos(angle)).toBeLessThan(0);
        expect(zSide * Math.sin(angle)).toBeLessThan(0);
      }
    }
  }
});
