import { describe, expect, it } from "vitest";
import { defensiveLineReference } from "./v3-defensive-line";
describe("v3 defensive line reference", () => {
  it("uses the actual defenders rather than a deep attacker or the goalkeeper", () => {
    const players = [
      { side: "home", pos: "GK", x: -50, sentOff: false },
      { side: "home", pos: "FW", x: -44, sentOff: false },
      { side: "home", pos: "DF", x: -21, sentOff: false },
      { side: "home", pos: "DF", x: -25, sentOff: false },
      { side: "home", pos: "DF", x: -49, sentOff: true },
      { side: "away", pos: "FW", x: 44, sentOff: false },
      { side: "away", pos: "DF", x: 23, sentOff: false },
      { side: "away", pos: "DF", x: 27, sentOff: false },
    ] as const;
    expect(defensiveLineReference(players, "home", 1)).toBe(-25);
    expect(defensiveLineReference(players, "away", -1)).toBe(27);
  });
  it("falls back to active outfield players when all defenders are unavailable", () => {
    expect(
      defensiveLineReference(
        [
          { side: "home", pos: "DF", x: -30, sentOff: true },
          { side: "home", pos: "MF", x: -16, sentOff: false },
        ],
        "home",
        1,
      ),
    ).toBe(-16);
    expect(defensiveLineReference([], "away", -1)).toBe(0);
  });
});
