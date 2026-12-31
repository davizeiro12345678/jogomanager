import { describe, expect, it } from "vitest";
import { createStadiumCosmeticRng } from "@/components/game/stadium/stadium-cosmetics";
import { awayCorner } from "./bowl-attendance";
import { AWAY_SECTOR, olaPlans, setOla } from "./crowd-motion";
import { bowlLayout, bowlSeats } from "./stadium-bowl-layout";

const plans = (fixture: string) => olaPlans(createStadiumCosmeticRng(fixture, "ola"));

describe("crowd motion", () => {
  it("knows from a seat's place alone whether a visitor sits there", () => {
    for (const rings of [4, 6, 9, 11, 16]) {
      const { count, positions, stands, along } = bowlSeats(bowlLayout(rings));
      let wrong = 0;
      for (let seat = 0; seat < count; seat++) {
        const inside =
          positions[seat * 3]! < AWAY_SECTOR.x && positions[seat * 3 + 2]! < AWAY_SECTOR.z;
        if (inside !== awayCorner(stands[seat]!, along[seat]!)) wrong++;
      }
      expect(wrong).toBe(0);
    }
  });

  it("repeats the same olas for one fixture and others for another", () => {
    expect(plans("fla|pal")).toEqual(plans("fla|pal"));
    expect(plans("fla|pal")).not.toEqual(plans("fla|bot"));
  });

  it("lets an ola rise, run and end, with calm stands most of the match", () => {
    const list = plans("fla|pal");
    const ola = { x: 0, y: 0 };
    let calm = 0;
    let before = 0;
    const frames = 90 * 60 * 10;
    for (let frame = 0; frame < frames; frame++) {
      setOla(ola, list, frame / 10);
      expect(Number.isFinite(ola.x)).toBe(true);
      expect(ola.y).toBeGreaterThanOrEqual(0);
      expect(ola.y).toBeLessThanOrEqual(1);
      // Never cut in or out: at most a third of the way per second.
      expect(Math.abs(ola.y - before)).toBeLessThan(0.05);
      before = ola.y;
      if (ola.y === 0) calm++;
    }
    expect(calm / frames).toBeGreaterThan(0.5);
    expect(calm / frames).toBeLessThan(0.85);
  });
});
