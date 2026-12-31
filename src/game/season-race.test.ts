import { expect, it } from "vitest";
import { getLeague } from "./data/leagues";
import { computeTable, generateFixtures } from "./season";
import { seasonRace } from "./season-race";
import type { CareerState } from "./types";

const leagueId = "bra";

function careerAfter(rounds: number) {
  const clubs = getLeague(leagueId).clubs.map((c) => c.id);
  const fixtures = generateFixtures(leagueId, "race", clubs).map((f, i) =>
    f.round <= rounds ? { ...f, homeGoals: (i * 7) % 4, awayGoals: (i * 5) % 3 } : f,
  );
  return {
    leagueId,
    clubId: clubs[0]!,
    fixtures,
    leagueClubs: undefined,
  } as unknown as CareerState;
}

it("ends every line where the league table puts the club", () => {
  const career = careerAfter(9);
  const race = seasonRace(career);
  expect(race.rounds).toBe(9);
  computeTable(career).forEach((row, index) => {
    const club = race.clubs.find((c) => c.clubId === row.clubId)!;
    expect(club.positions).toHaveLength(9);
    expect(club.positions.at(-1)).toBe(index + 1);
    expect(club.points.at(-1)).toBe(row.pts);
  });
});

it("gives each round a full set of different positions and never loses points", () => {
  const race = seasonRace(careerAfter(6));
  for (let round = 0; round < 6; round++) {
    const taken = race.clubs.map((c) => c.positions[round]).sort((a, b) => a! - b!);
    expect(taken).toEqual(race.clubs.map((_, i) => i + 1));
  }
  for (const club of race.clubs)
    for (let i = 1; i < club.points.length; i++)
      expect(club.points[i]!).toBeGreaterThanOrEqual(club.points[i - 1]!);
});

it("has nothing to draw before the first match", () => {
  expect(seasonRace(careerAfter(0)).rounds).toBe(0);
});
