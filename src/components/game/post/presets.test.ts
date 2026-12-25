import { describe, expect, it } from "vitest";
import { matchLighting } from "@/game/match-lighting";
import { focusRangeAt, postPreset } from "./presets";

/** Dimmest floodlight lens in StadiumFloodlights. */
const LAMP = 2.8;

describe("bloom threshold in scene light", () => {
  it.each(["dia", "entardecer", "noite"] as const)(
    "at %s glows for the lamps and never for a white shirt",
    (time) => {
      const light = matchLighting(time, "seco", false);
      // The sun and the sky never both reach a surface head-on.
      const shirt = (0.9 / Math.PI) * (light.keyIntensity + light.hemiIntensity * 0.5);
      for (const moment of ["match", "replay", "drama"] as const)
        for (const quality of ["alta", "media"] as const) {
          const { bloomThreshold } = postPreset(quality, moment, time);
          expect(bloomThreshold).toBeGreaterThan(shirt);
          expect(bloomThreshold).toBeLessThan(LAMP);
        }
    },
  );
});

describe("the lens on a goal", () => {
  it("keeps the scorer and his huddle sharp in a close-up and melts the stand", () => {
    const range = focusRangeAt(12);
    expect(range).toBeGreaterThan(6 * 2);
    expect(range).toBeLessThan(25);
  });

  it("leaves a wide shot sharp from end to end", () => {
    expect(focusRangeAt(60)).toBeGreaterThan(400);
  });
});
