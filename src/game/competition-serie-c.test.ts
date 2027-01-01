import { describe, expect, it, vi } from "vitest";

import { advanceRound, initCareer } from "./career";
import { getLeague } from "./data/leagues";
import { SERIE_D_IDS } from "./data/serie-d";
import { applyPyramid, pyramidZones } from "./pyramid";
import { leagueClubIds } from "./league-clubs";
import { computeTable, generateFixtures, nextFixture } from "./season";
import { seasonRace } from "./season-race";
import { simulateDivisionTable, tableGroups } from "./standings";
import type { CareerState } from "./types";

const clubs = (size: number) =>
  ["bra3", ...SERIE_D_IDS].flatMap((id) => getLeague(id).clubs.map((c) => c.id)).slice(0, size);
const score = (state: CareerState): CareerState => {
  const last = Math.max(...state.fixtures.map((f) => f.round));
  return {
    ...state,
    pressure: 0,
    round: last,
    fixtures: state.fixtures.map((f, i) =>
      f.round < last ? { ...f, homeGoals: i % 4, awayGoals: i % 3 } : f,
    ),
  };
};
const career = (size: number, year: number) => {
  const ids = clubs(size);
  const state = initCareer("bra3", ids[0]!, "Teste");
  return {
    ...state,
    season: year - 2025,
    calendarYear: year,
    leagueClubs: { bra3: ids },
    fixtures: generateFixtures("bra3", "teste", ids),
  };
};

describe("Série C no formato da CBF", () => {
  it.each([
    [2026, 20, 190, 19],
    [2027, 24, 276, 23],
    [2028, 28, 364, 26],
  ])("%i: %i clubes, %i jogos em %i rodadas", (year, size, matches, rounds) => {
    const state = career(size, year);
    expect(state.fixtures).toHaveLength(matches);
    expect(Math.max(...state.fixtures.map((f) => f.round))).toBe(rounds);
    const ready = score(state);
    const table = computeTable({
      ...ready,
      fixtures: ready.fixtures.map((f) => ({ ...f, homeGoals: 1, awayGoals: 0 })),
    });
    expect(table).toHaveLength(size);
    expect(table.every((row) => row.p === rounds)).toBe(true);
    // Closing the season raises no notice about the calendar.
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const next = advanceRound(ready, nextFixture(ready) ? { hg: 1, ag: 1 } : null, [], "Liga", 0);
    expect(next.season).toBe(ready.season + 1);
    expect(next.news.filter((n) => n.id.startsWith("integrity-"))).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
    expect(next.competitionHistory!.at(-1)!.champions["competition:bra-serie-c"]).toBeTruthy();
  });

  it("em 2028 os oito que disputam o acesso são quatro de cada grupo, e caem três de cada", () => {
    const state = score(career(28, 2028));
    const groups = tableGroups("bra3", leagueClubIds(state), state.fixtures)!;
    expect(groups.map((g) => g.length)).toEqual([14, 14]);
    const table = computeTable(state);
    const from = (rows: typeof table) => rows.filter((r) => groups[0]!.includes(r.clubId)).length;
    expect(from(table.slice(0, 8))).toBe(4);
    expect(from(table.slice(-6))).toBe(3);
    const zones = pyramidZones("bra3", 28, undefined, 2028);
    expect(zones.slice(0, 8)).toEqual(Array(8).fill("playoff"));
    expect(zones.filter((z) => z === "rebaixamento")).toHaveLength(6);
    const race = seasonRace(state);
    const mine = race.clubs.find((c) => c.clubId === table[0]!.clubId)!;
    expect(mine.positions.at(-1)).toBe(1);
    const move = applyPyramid(state, table)!;
    const down = move.movements.filter((m) => m.to === "bra3").flatMap((m) => m.relegated);
    expect([...down].sort()).toEqual(
      table
        .slice(-6)
        .map((r) => r.clubId)
        .sort(),
    );
  });

  it("um save com a tabela única de 28 clubes termina como começou", () => {
    const state = career(28, 2028);
    const ids = leagueClubIds(state);
    const old = {
      ...state,
      fixtures: ids.flatMap((home, i) =>
        ids
          .filter((away) => away !== home)
          .map((away, j) => ({
            round: 1 + ((i + j) % 54),
            home,
            away,
            homeGoals: 1,
            awayGoals: 0,
          })),
      ),
    };
    expect(tableGroups("bra3", ids, old.fixtures)).toBeNull();
    expect(computeTable(old).every((row) => row.p === 54)).toBe(true);
  });

  it("a divisão simulada tem o mesmo número de jogos da que se joga", () => {
    for (const [size, games] of [
      [20, 19],
      [24, 23],
      [28, 26],
    ] as const)
      for (const row of simulateDivisionTable(clubs(size), "Brasil", "s", "bra3"))
        expect(row.p).toBe(games);
    expect(simulateDivisionTable(clubs(20), "Brasil", "s", "bra2")[0]!.p).toBe(38);
  });
});
