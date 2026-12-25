import { describe, expect, it } from "vitest";
import { LED_ADVERTS, ledSlide } from "./stadium-led";

describe("ad ribbon", () => {
  const steps = Array.from({ length: 9 * 60 * LED_ADVERTS }, (_, frame) => frame / 60);

  it("rests on whole adverts most of the time and never jumps while sliding", () => {
    let resting = 0;
    for (const time of steps) {
      const offset = ledSlide(time, false);
      expect(offset).toBeGreaterThanOrEqual(0);
      expect(offset).toBeLessThan(1);
      const next = ledSlide(time + 1 / 60, false);
      expect((next - offset + 1) % 1).toBeLessThan(0.004);
      if (Math.abs(offset * LED_ADVERTS - Math.round(offset * LED_ADVERTS)) < 1e-6) resting++;
    }
    expect(resting / steps.length).toBeGreaterThan(0.8);
  });

  it("changes adverts without any slide under reduced motion", () => {
    for (const time of steps)
      expect(ledSlide(time, true) * LED_ADVERTS).toBeCloseTo((Math.floor(time / 9) + 1) % 8, 6);
  });
});
