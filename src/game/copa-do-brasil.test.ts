import { describe, expect, it } from "vitest";

import { advanceRound, initCareer } from "./career";
import { copaDoBrasilPhases, SERIE_D_ENTRY } from "./competition-brazil";
import { stateOf } from "./brazil-states";
import { createCups, cupStageName, playCupStage } from "./cup";
import { getLeague } from "./data/leagues";
import { nextFixture } from "./season";
import type { CareerState, CupState } from "./types";

const start = (leagueId: string) => initCareer(leagueId, getLeague(leagueId).clubs[0]!.id, "Teste");
const copa = (state: CareerState) =>
  createCups(state).find((c) => c.competitionId === "national:Brasil")!;
function finish(cup: CupState, state: CareerState): CupState {
  for (let i = 0; i < 12 && !cup.winner; i++) cup = playCupStage(cup, state).cup;
  return cup;
}
const count = (cup: CupState) =>
  Array.from({ length: 9 }, (_, i) => cup.ties.filter((t) => t.round === i - 5).length);

describe("Copa do Brasil com entrada escalonada", () => {
  it.each([
    [2026, 126, [14, 44, 24, 12, 16, 8, 4, 2, 1]],
    [2027, 128, [20, 40, 24, 12, 16, 8, 4, 2, 1]],
  ])("%i: %i clubes nas nove fases do regulamento", (year, clubs, matches) => {
    const state = { ...start("y5079k"), calendarYear: year };
    const first = copa(state);
    expect(first.phases).toEqual(copaDoBrasilPhases(year));
    expect(first.ties.length * 2 + first.automaticEntrants!.length).toBe(clubs);
    const cup = finish(first, state);
    expect(count(cup)).toEqual(matches);
    expect(cup.automaticEntrants).toEqual([]);
    expect(new Set(cup.ties.flatMap((t) => [t.home, t.away])).size).toBe(clubs);
    expect(cup.winner).toBeTruthy();
    expect(finish(copa(state), state)).toEqual(cup);
    // Nobody plays twice in a phase, and only winners and newcomers go on.
    for (let round = -5; round <= 3; round++) {
      const ids = cup.ties.filter((t) => t.round === round).flatMap((t) => [t.home, t.away]);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("a Série A entra na quinta fase, e clubes do mesmo estado não se cruzam nas duas primeiras", () => {
    for (let season = 1; season <= 6; season++) {
      const state = { ...start("bra"), season, calendarYear: 2025 + season };
      const cup = finish(copa(state), state);
      const top = new Set(getLeague("bra").clubs.map((c) => c.id));
      const before = cup.ties.filter((t) => t.round < -1).flatMap((t) => [t.home, t.away]);
      expect(before.some((id) => top.has(id))).toBe(false);
      const fifth = cup.ties.filter((t) => t.round === -1);
      expect(fifth.flatMap((t) => [t.home, t.away]).filter((id) => top.has(id))).toHaveLength(20);
      for (const t of cup.ties.filter((t) => t.round < -3))
        expect(stateOf(t.home), `${t.home} x ${t.away}`).not.toBe(stateOf(t.away));
    }
  });

  it("dá nome às fases pelo número de clubes", () => {
    const cup = copa(start("y5079k"));
    expect([-5, -4, -3, -2, -1, 0, 3].map((s) => cupStageName(cup, s))).toEqual([
      "Fase de 28 clubes",
      "Fase de 88 clubes",
      "Fase de 48 clubes",
      "Fase de 24 clubes",
      "Fase de 32 clubes",
      "Oitavas de final",
      "Final",
    ]);
  });

  it("termina dentro da temporada curta da Série D e dá vagas no ano seguinte", () => {
    let state = start("y5079k");
    while (state.season === 1)
      state = advanceRound(
        { ...state, pressure: 0, approval: 90 },
        nextFixture(state) ? { hg: 0, ag: 0 } : null,
        [],
        "Liga",
        0,
      );
    expect(state.competitionHistory![0]!.champions["national:Brasil"]).toBeTruthy();
    const next = copa(state);
    expect(next.phases![0]!.size).toBe(40);
    const serieD = state.competitionHistory![0]!.champions["competition:bra-serie-d"]!;
    // The champion of Série D waits for the third phase, behind the clubs of the second.
    expect(next.ties.some((t) => t.home === serieD || t.away === serieD)).toBe(false);
    expect(next.automaticEntrants).toContain(serieD);
    expect(state.qualifications!.filter((e) => e.competitionId === SERIE_D_ENTRY).length).toBe(
      state.qualifications!.filter((e) => e.name === "Brasileirão Série D").length,
    );
  });

  it("uma copa em andamento num save antigo segue na chave única até o campeão", () => {
    const state = start("bra");
    const clubs = getLeague("bra").clubs.map((c) => c.id);
    const old: CupState = {
      id: "national",
      competitionId: "national:Brasil",
      name: "Copa do Brasil",
      stage: 0,
      ties: Array.from({ length: 8 }, (_, i) => ({
        round: 0,
        home: clubs[i * 2]!,
        away: clubs[i * 2 + 1]!,
        hg: null,
        ag: null,
      })),
      automaticEntrants: [],
      out: false,
      winner: null,
      everyRounds: 4,
    };
    const cup = finish(old, state);
    expect([0, 1, 2, 3].map((r) => cup.ties.filter((t) => t.round === r).length)).toEqual([
      8, 4, 2, 1,
    ]);
    expect(cup.winner).toBeTruthy();
  });

  it("vista de fora do Brasil, a copa continua com a Série A em chave única", () => {
    expect(copa(start("eng")).phases).toBeUndefined();
  });
});
