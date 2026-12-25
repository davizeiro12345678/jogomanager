import { describe, expect, it } from "vitest";
import { readChange, type ShirtNumber } from "./sideline-change";

const team = (...numbers: number[]) => numbers.map((number) => ({ id: `p${number}`, number }));

describe("the fourth official's board", () => {
  it("stays dark for the line-ups and for a match without changes", () => {
    const roster: ShirtNumber[] = [];
    expect(readChange(roster, team(1, 2, 3))).toBeNull();
    expect(readChange(roster, team(1, 2, 3))).toBeNull();
  });

  it("shows who comes on and who leaves, once", () => {
    const roster: ShirtNumber[] = [];
    readChange(roster, team(1, 2, 3));
    expect(readChange(roster, team(1, 19, 3))).toEqual({ on: 19, off: 2 });
    expect(readChange(roster, team(1, 19, 3))).toBeNull();
  });

  it("does not take a shorter side or a change of places for a substitution", () => {
    const roster: ShirtNumber[] = [];
    readChange(roster, team(1, 2, 3, 4));
    expect(readChange(roster, team(1, 3, 4))).toBeNull();
    expect(readChange(roster, team(4, 3, 1))).toBeNull();
    expect(readChange(roster, team(4, 3, 20))).toEqual({ on: 20, off: 1 });
  });

  it("announces nothing when another match takes the pitch", () => {
    const roster: ShirtNumber[] = [];
    readChange(roster, team(1, 2, 3));
    expect(readChange(roster, team(7, 8, 9))).toBeNull();
    expect(readChange(roster, team(7, 8, 10))).toEqual({ on: 10, off: 9 });
  });
});
