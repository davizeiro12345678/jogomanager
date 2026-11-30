import { describe, expect, it } from "vitest";
import { selectV3ShotTechnique } from "./v3-shot-technique";
describe("v3 physical shot selection", () => {
  it("never requests an aerial technique from grounded possession", () => {
    for (let i = 0; i < 100; i++)
      expect(["shot", "shotPlaced", "chip", "shotPower"]).toContain(
        selectV3ShotTechnique(15, 0.12, i / 100),
      );
  });
  it("selects aerial contact only at plausible ball heights", () => {
    expect(selectV3ShotTechnique(15, 0.9, 0.2)).toBe("volley");
    expect(selectV3ShotTechnique(12, 1.5, 0.03)).toBe("bicycle");
    expect(selectV3ShotTechnique(15, 0.12, 0.2)).toBe("shotPlaced");
  });
  it("retains power shots over long range and handles invalid height", () => {
    expect(selectV3ShotTechnique(24, 0.12, 0.1)).toBe("shotPower");
    expect(selectV3ShotTechnique(12, NaN, 0.2)).toBe("shotPlaced");
  });
});
