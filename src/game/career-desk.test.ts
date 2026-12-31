import { describe, expect, it } from "vitest";

import {
  matchReadiness,
  recentMatches,
  replacementsFor,
  seasonStanding,
  squadAvailability,
  swapStarter,
} from "./career-desk";
import { initCareer } from "./career";
import { careerMatchEligibilityInput, getMatchEligibilityFailure } from "./match-eligibility";
import type { CareerState, Player } from "./types";

const base = initCareer("bra", "fla", "Marina Duarte");

/** A copy with some starters changed; `slot` counts from 0. */
function withStarters(changes: Record<number, Partial<Player>>): CareerState {
  const players = { ...base.players };
  for (const [slot, change] of Object.entries(changes)) {
    const id = base.lineup[Number(slot)]!;
    players[id] = { ...players[id]!, ...change };
  }
  return { ...base, players };
}
const rested = Object.fromEntries(
  base.lineup.map((_, slot) => [
    slot,
    { condition: 95, injuryWeeks: 0, suspended: false } satisfies Partial<Player>,
  ]),
);

describe("matchReadiness", () => {
  it("is ready only with eleven rested, available starters", () => {
    expect(matchReadiness(withStarters(rested))).toMatchObject({
      verdict: "ready",
      available: 11,
      missing: 0,
      out: [],
      tired: [],
    });
  });

  it("puts an unavailable starter before tiredness, and names him once", () => {
    const career = withStarters({
      ...rested,
      2: { condition: 30, injuryWeeks: 3, suspended: false },
      5: { condition: 40, injuryWeeks: 0, suspended: false },
      7: { condition: 90, injuryWeeks: 0, suspended: true },
    });
    const result = matchReadiness(career);
    expect(result.verdict).toBe("out");
    expect(result.available).toBe(9);
    expect(result.out.map((p) => p.id)).toEqual([career.lineup[2], career.lineup[7]]);
    // The injured man is also tired; he must not be counted in both lists.
    expect(result.tired.map((p) => p.id)).toEqual([career.lineup[5]]);
  });

  it("says that nobody is in goal before the match refuses to start", () => {
    const career = withStarters({ ...rested, 0: { pos: "DF", condition: 95 } });
    expect(matchReadiness(career)).toMatchObject({ verdict: "keeper", available: 11, missing: 0 });
    // The rule of the match itself, so both pages agree.
    expect(getMatchEligibilityFailure(careerMatchEligibilityInput(career))?.code).toBe(
      "goalkeeper",
    );
  });

  it("asks for the missing names when the line-up is short", () => {
    const career = { ...withStarters(rested), lineup: base.lineup.slice(0, 9) };
    expect(matchReadiness(career)).toMatchObject({ verdict: "short", available: 9, missing: 2 });
  });

  it("ignores a line-up id that no longer belongs to the squad", () => {
    const career = { ...withStarters(rested), lineup: ["sold-player", ...base.lineup.slice(1)] };
    expect(matchReadiness(career)).toMatchObject({ verdict: "short", available: 10, missing: 1 });
  });

  it("warns below 65 of condition, not at 65", () => {
    expect(matchReadiness(withStarters({ ...rested, 0: { condition: 65 } })).verdict).toBe("ready");
    expect(matchReadiness(withStarters({ ...rested, 0: { condition: 64 } })).verdict).toBe("tired");
  });
});

describe("seasonStanding", () => {
  it("never claims the goal is met without a place in the table", () => {
    const outside = { ...base, clubId: "nowhere" } as CareerState;
    expect(seasonStanding(outside)).toMatchObject({
      position: null,
      points: 0,
      onTarget: false,
      started: false,
    });
  });

  it("compares the place with the board's goal", () => {
    const { position } = seasonStanding(base);
    expect(position).toBeGreaterThan(0);
    expect(seasonStanding({ ...base, objective: position! }).onTarget).toBe(true);
    expect(seasonStanding({ ...base, objective: position! - 1 }).onTarget).toBe(false);
  });

  it("does not judge a club before its first match", () => {
    expect(seasonStanding(base).started).toBe(false);
    const { fixtures } = base;
    const first = fixtures.find((f) => f.home === base.clubId || f.away === base.clubId)!;
    const played = { round: first.round, home: first.home, away: first.away, hg: 1, ag: 0 };
    const career = { ...base, results: [played] } as unknown as CareerState;
    expect(seasonStanding(career).started).toBe(true);
  });
});

describe("squadAvailability", () => {
  it("does not count injured or suspended players as available", () => {
    const career = withStarters({
      ...rested,
      1: { injuryWeeks: 2, suspended: true },
      3: { injuryWeeks: 0, suspended: true },
    });
    const total = Object.keys(career.players).length;
    const squad = squadAvailability(Object.values(career.players));
    const before = Object.values(base.players).filter(
      (p) => !base.lineup.includes(p.id) && (p.injuryWeeks > 0 || p.suspended),
    ).length;
    // One player is both injured and suspended: he is out once.
    expect(squad.available).toBe(total - 2 - before);
    expect(squad.injured + squad.suspended).toBeGreaterThanOrEqual(3);
  });
});

describe("recentMatches", () => {
  it("reads each score from the club's side, newest first", () => {
    const career = {
      ...base,
      results: [
        { round: 1, home: "fla", away: "san", hg: 2, ag: 1 },
        { round: 1, home: "bah", away: "gre", hg: 0, ag: 0 },
        { round: 2, home: "san", away: "fla", hg: 3, ag: 0 },
        { round: 3, home: "fla", away: "bah", hg: 1, ag: 1 },
      ],
    } as unknown as CareerState;
    expect(recentMatches(career, 2)).toEqual([
      { round: 3, rivalId: "bah", atHome: true, goalsFor: 1, goalsAgainst: 1, result: "E" },
      { round: 2, rivalId: "san", atHome: false, goalsFor: 0, goalsAgainst: 3, result: "D" },
    ]);
  });
});

describe("replacementsFor", () => {
  it("offers only available reserves, the starter's own sector first", () => {
    const career = withStarters(rested);
    const outId = career.lineup.find((id) => career.players[id]!.pos === "DF")!;
    const slot = career.lineup.indexOf(outId);
    const options = replacementsFor(career, slot);
    expect(options.length).toBeGreaterThan(0);
    for (const player of options) {
      expect(career.lineup).not.toContain(player.id);
      expect(player.injuryWeeks > 0 || player.suspended).toBe(false);
      expect(player.clubId).toBe(career.clubId);
    }
    // Defenders lead, and inside each sector the best come first.
    const firstOther = options.findIndex((p) => p.pos !== "DF");
    const own = options.slice(0, firstOther < 0 ? undefined : firstOther);
    expect(own.length).toBeGreaterThan(0);
    expect(options.slice(own.length).some((p) => p.pos === "DF")).toBe(false);
    expect(own.map((p) => p.ovr)).toEqual([...own.map((p) => p.ovr)].sort((a, b) => b - a));
  });

  it("never offers an outfield player before a goalkeeper for the goal", () => {
    const career = withStarters(rested);
    const slot = career.lineup.findIndex((id) => career.players[id]!.pos === "GK");
    expect(replacementsFor(career, slot)[0]!.pos).toBe("GK");
  });

  it("still suggests names for a slot whose player left the club", () => {
    const career = { ...withStarters(rested), lineup: ["sold-player", ...base.lineup.slice(1)] };
    // Slot 0 is the goal, and only the formation can say so once the player is gone.
    expect(replacementsFor(career, 0)[0]!.pos).toBe("GK");
  });
});

describe("swapStarter", () => {
  it("trades places with the bench and touches nothing else", () => {
    const career = withStarters(rested);
    const inId = career.bench[0]!;
    const outId = career.lineup[4]!;
    const next = swapStarter(career, outId, inId);
    expect(next.lineup[4]).toBe(inId);
    expect(next.bench).toContain(outId);
    expect(next.bench).not.toContain(inId);
    expect(next.lineup).toHaveLength(career.lineup.length);
    expect({ ...next, lineup: 0, bench: 0 }).toEqual({ ...career, lineup: 0, bench: 0 });
  });

  it("refuses a man who is not a starter, or who already is one", () => {
    const career = withStarters(rested);
    expect(swapStarter(career, "nobody", career.bench[0]!)).toBe(career);
    expect(swapStarter(career, career.lineup[0]!, career.lineup[1]!)).toBe(career);
  });
});
