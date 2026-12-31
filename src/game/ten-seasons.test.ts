import { describe, expect, it, vi } from "vitest";

import { advanceRound, initCareer } from "./career";
import { sameClub } from "./competition-season";
import { CLUBS, getLeague } from "./data/leagues";
import { SERIE_D_IDS } from "./data/serie-d";
import { leagueCapacity, leagueClubIds } from "./league-clubs";
import { pyramidTiers } from "./pyramid";
import { computeTable, nextFixture } from "./season";
import type { CareerState } from "./types";

/** Scores the league at once and plays the knock-out week by week, as the career does. */
function season(state: CareerState): CareerState {
  const last = Math.max(...state.fixtures.map((f) => f.round));
  let next: CareerState = {
    ...state,
    round: last,
    fixtures: state.fixtures.map((f, i) =>
      f.round < last ? { ...f, homeGoals: (i + state.season) % 4, awayGoals: i % 3 } : f,
    ),
  };
  while (next.season === state.season)
    next = advanceRound(
      { ...next, pressure: 0, approval: 90, sacked: false },
      nextFixture(next) ? { hg: next.round % 3, ag: next.round % 2 } : null,
      [],
      "Liga",
      0,
    );
  return next;
}

describe("dez temporadas de carreira", () => {
  it.each(["y5079a", "bra3", "bra", "x5684", "rou", "eng2", "ned2", "jpn"])(
    "%s: nenhuma liga perde clube e o clube do jogador continua no calendário",
    { timeout: 120_000 },
    (leagueId) => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      let state = initCareer(leagueId, getLeague(leagueId).clubs[2]!.id, "Teste");
      const brazil = getLeague(leagueId).country === "Brasil";
      for (let year = 2027; year <= 2036; year++) {
        state = season(state);
        expect(state.calendarYear).toBe(year);
        const ids = pyramidTiers(brazil ? "bra" : leagueId)!.flat();
        for (const id of ids)
          expect(leagueClubIds(state, id).length, `${id} em ${year}`).toBe(
            leagueCapacity(id, year),
          );
        const clubs = ids.flatMap((id) => leagueClubIds(state, id));
        for (const [i, id] of clubs.entries())
          expect(
            clubs.findIndex((other) => (brazil ? sameClub(other, id) : other === id)),
            `${CLUBS[id]?.name} em ${year}`,
          ).toBe(i);
        expect(clubs.every((id) => CLUBS[id])).toBe(true);
        expect(computeTable(state).map((r) => r.clubId)).toContain(state.clubId);
        expect(nextFixture(state) ?? state.fixtures.length).toBeTruthy();
        if (SERIE_D_IDS.includes(state.leagueId)) expect(computeTable(state)).toHaveLength(6);
      }
      expect(warn.mock.calls).toEqual([]);
      warn.mockRestore();
    },
  );
});
