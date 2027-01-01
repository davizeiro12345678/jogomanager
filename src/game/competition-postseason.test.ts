import { describe, expect, it, vi } from "vitest";

import { autoWeek } from "./autoplay";
import { advanceRound, initCareer, migrateCareer } from "./career";
import { livePostSeason } from "./competition-format";
import { SERIE_D_IDS } from "./data/serie-d";
import { leagueClubIds } from "./league-clubs";
import { computeTable, nextFixture } from "./season";
import { seasonRace } from "./season-race";
import type { CareerState } from "./types";

/** A Série D career on the last round of the groups, with the club in the given place. */
function lastGroupRound(place: number): CareerState {
  const state = initCareer("y5079k", leagueClubIds({} as CareerState, "y5079k")[0]!, "Teste");
  const rivals = leagueClubIds(state).filter((id) => id !== state.clubId);
  const order = [...rivals.slice(0, place - 1), state.clubId, ...rivals.slice(place - 1)];
  return {
    ...state,
    round: 10,
    pressure: 0,
    fixtures: state.fixtures.map((f) => {
      const home = order.indexOf(f.home) < order.indexOf(f.away);
      return f.round === 10 ? f : { ...f, homeGoals: home ? 2 : 0, awayGoals: home ? 0 : 2 };
    }),
  };
}
const week = (state: CareerState, won: boolean) => {
  const match = nextFixture(state);
  const home = match?.home === state.clubId;
  const score = !match ? null : home === won ? { hg: 3, ag: 0 } : { hg: 0, ag: 3 };
  return advanceRound({ ...state, pressure: 0, approval: 90 }, score, [], "Liga", 0);
};

describe("mata-mata da Série D na carreira", () => {
  it("continua o calendário até a final e dá um campeão nacional", () => {
    let state = week(lastGroupRound(1), true);
    const table = computeTable(state);
    const race = seasonRace(state);
    const seen: string[] = [];
    while (state.season === 1) {
      expect(livePostSeason(state)).toBeTruthy();
      const match = nextFixture(state)!;
      expect(match.stage).toBeTruthy();
      if (match.leg === 1) seen.push(match.stage!);
      // The table of the group stays as it ended.
      expect(computeTable(state)).toEqual(table);
      expect(seasonRace(state)).toEqual(race);
      state = week(JSON.parse(JSON.stringify(state)), true);
      expect(state.round <= 23).toBe(true);
    }
    expect(seen).toEqual(["d-b", "d-c", "d-d", "d-qf", "d-sf", "d-f"]);
    expect(state.leagueId).toBe("bra3");
    expect(state.postSeason).toBeUndefined();
    expect(state.fixtures.every((f) => !f.stage)).toBe(true);
    expect(state.trophies).toContainEqual({ season: 1, name: "Brasileirão Série D" });
    expect(state.history[0]!.championId).toBe(state.clubId);
    expect(state.competitionHistory![0]!.champions["competition:bra-serie-d"]).toBe(state.clubId);
    expect(state.news.some((n) => n.id.startsWith("integrity-"))).toBe(false);
  });

  it("fecha a temporada na eliminação e mantém o que já foi jogado", () => {
    let state = week(lastGroupRound(4), true);
    expect(state.season).toBe(1);
    // The fourth of the group does not decide at home.
    const first = nextFixture(state)!;
    expect(first.home).toBe(state.clubId);
    expect(state.fixtures.filter((f) => f.stage === "d-b")).toHaveLength(64);
    state = week(week(state, false), false);
    expect(state.season).toBe(2);
    const tie = state.competitionHistory![0]!.playoffs!.find(
      (t) => t.home === first.home && t.away === first.away,
    )!;
    expect(tie).toMatchObject({ winner: first.away, first: { hg: 0, ag: 3 } });
    expect(state.leagueId).not.toBe("bra3");
  });

  it("quem fica fora dos quatro encerra na décima rodada, com campeão do mesmo jeito", () => {
    const state = week(lastGroupRound(6), false);
    expect(state.season).toBe(2);
    expect(state.competitionHistory![0]!.champions["competition:bra-serie-d"]).toBeTruthy();
  });

  it("perde nas quartas e joga a repescagem pelo acesso", () => {
    let state = week(lastGroupRound(1), true);
    for (let i = 0; i < 6; i++) state = week(state, true);
    expect(nextFixture(state)!.stage).toBe("d-qf");
    state = week(week(state, false), false);
    expect(nextFixture(state)!.stage).toBe("d-po");
    state = week(week(state, true), true);
    expect(state.season).toBe(2);
    expect(state.leagueId).toBe("bra3");
    expect(state.trophies).toEqual([]);
  });

  it("não cobra viagem nem bilheteria e não cansa o elenco: a semana conta como folga", () => {
    const state = week(lastGroupRound(1), true);
    const before = state.finances.budget;
    const player = Object.values(state.players).find((p) => p.clubId === state.clubId)!;
    const suspended = {
      ...state,
      players: { ...state.players, [player.id]: { ...player, suspended: true } },
    };
    const next = week(suspended, true);
    const bye = advanceRound(
      { ...suspended, fixtures: suspended.fixtures.filter((f) => f.stage !== "d-b") },
      null,
      [],
      "Liga",
      0,
    );
    expect(next.finances.budget).not.toBe(before);
    expect(next.financeLedger![0]).toMatchObject({ label: "Operação semanal sem partida" });
    // The ban is served by the match, even in a week that does not count.
    expect(next.players[player.id]!.suspended).toBe(false);
    expect(bye.round).toBeGreaterThan(0);
  });

  it("um save sem os campos novos entra no mata-mata, e a simulação automática também joga", () => {
    const { postSeason: _none, ...old } = lastGroupRound(2);
    let state = migrateCareer(JSON.parse(JSON.stringify(old)));
    let knockout = 0;
    vi.spyOn(console, "warn").mockImplementation(() => {});
    while (state.season === 1) {
      const played = autoWeek({ ...state, pressure: 0, approval: 90 }, 0)!;
      if (nextFixture(state)?.stage) knockout++;
      state = played.state;
    }
    expect(knockout).toBeGreaterThanOrEqual(2);
    expect(leagueClubIds(state)).toContain(state.clubId);
    expect(SERIE_D_IDS.flatMap((id) => leagueClubIds(state, id))).toHaveLength(96);
  });
});
