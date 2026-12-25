import { describe, expect, it } from "vitest";

import { FORMATIONS } from "@/game/formations";
import { type PitchPlace, pitchPlaces } from "./pitch-places";

type Formation = keyof typeof FORMATIONS;
const ALL = Object.keys(FORMATIONS) as Formation[];

/** The pitch on a 390 px phone; `--spread` is 44% there. */
const WIDTH = 332;
const HEIGHT = (WIDTH * 7) / 5;
const SPREAD = 0.44 * WIDTH;
/** The rule of `.squad-shirt-name` in squad-page.css. */
const nameWidth = ({ side, beside, below }: PitchPlace) =>
  Math.min(88, beside * SPREAD - 2, 2 * below * SPREAD - 38, WIDTH - 2 * Math.abs(side) * SPREAD);

describe("pitchPlaces", () => {
  it.each(ALL)("lets no full name in %s cover another name or a shirt", (formation) => {
    const places = pitchPlaces(FORMATIONS[formation]);
    for (const a of places)
      for (const b of places) {
        if (a === b) continue;
        const lower = ((b.top - a.top) / 100) * HEIGHT;
        const apart = Math.abs(a.side - b.side) * SPREAD;
        // Name against name on the same line, then name against the shirt under it.
        if (Math.abs(lower) < 18)
          expect((nameWidth(a) + nameWidth(b)) / 2).toBeLessThanOrEqual(apart);
        if (lower > 0 && lower < 54) expect(nameWidth(a) / 2 + 18).toBeLessThanOrEqual(apart);
      }
  });

  it.each(ALL)("leaves a readable width for every name in %s", (formation) => {
    for (const place of pitchPlaces(FORMATIONS[formation]))
      expect(nameWidth(place)).toBeGreaterThanOrEqual(48);
  });

  it("gives the holding midfielder of a 4-3-3 the whole width of a long name", () => {
    expect(nameWidth(pitchPlaces(FORMATIONS["4-3-3"])[5]!)).toBe(88);
  });

  it("keeps the goalkeeper a step behind his defenders", () => {
    const places = pitchPlaces(FORMATIONS["4-3-3"]);
    expect(places[0]!.top).toBeGreaterThan(Math.max(...places.slice(1).map(({ top }) => top)));
  });
});
