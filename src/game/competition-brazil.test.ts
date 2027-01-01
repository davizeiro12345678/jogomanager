import { describe, expect, it } from "vitest";

import { drawSerieDGroups, SERIE_D_ENTRY } from "./competition-brazil";
import { stateOf } from "./brazil-states";
import {
  applyRegionalEntries,
  regionalFinals,
  resolveQualifications,
  sameClub,
  seasonTables,
} from "./competition-season";
import { FEDERATIONS } from "./data/federations";
import { CLUBS, getLeague, LEAGUES } from "./data/leagues";
import { SERIE_D_IDS } from "./data/serie-d";
import { applyPyramid, REGIONAL_LINKS } from "./pyramid";
import { leagueClubIds } from "./league-clubs";
import { simulateDivisionTable } from "./standings";
import type { CareerState } from "./types";

const NATIONALS = ["bra", "bra2", "bra3", ...SERIE_D_IDS];
const states = (clubs: string[]) => {
  const count = new Map<string, number>();
  for (const id of clubs) count.set(stateOf(id)!, (count.get(stateOf(id)!) ?? 0) + 1);
  return Math.max(...count.values());
};

/** One season of the whole country, as endSeason closes it. */
function turn(state: CareerState) {
  const table = simulateDivisionTable(
    leagueClubIds(state),
    "Brasil",
    `season-${state.season}-${state.leagueId}`,
  );
  const tables = seasonTables(state, table);
  const regional = regionalFinals(state, tables);
  const move = applyPyramid(state, table, undefined, tables)!;
  const entries = resolveQualifications(state, tables, regional.cups, move.leagueClubs);
  const next = applyRegionalEntries(
    { ...state, leagueId: move.leagueId },
    move.leagueClubs,
    entries,
    tables,
    move.knockouts["bra-serie-d"],
  );
  return { entries, move, next };
}
const start = (leagueId: string, clubId = getLeague(leagueId).clubs[0]!.id) =>
  ({ leagueId, clubId, season: 1, fixtures: [] }) as never as CareerState;

describe("vagas dos 27 estados", () => {
  it("soma 64 vagas na Série D e 102 na Copa do Brasil", () => {
    expect(FEDERATIONS).toHaveLength(27);
    expect(new Set(FEDERATIONS.map((f) => f.uf)).size).toBe(27);
    expect(FEDERATIONS.reduce((n, f) => n + f.serieD, 0)).toBe(64);
    expect(FEDERATIONS.reduce((n, f) => n + f.cup, 0)).toBe(102);
    expect(REGIONAL_LINKS["x5767"]).toMatchObject({ state: "SP", slots: 4, cupSlots: 6 });
    expect(REGIONAL_LINKS["x5678"]).toMatchObject({ state: "AP", slots: 2, cupSlots: 3 });
  });

  it("sabe o estado de todos os clubes das quatro divisões", () => {
    for (const id of NATIONALS.flatMap((l) => getLeague(l).clubs.map((c) => c.id)))
      expect(stateOf(id), CLUBS[id]!.name).toMatch(/^[A-Z]{2}$/);
    expect(FEDERATIONS.flatMap((f) => f.clubs)).toHaveLength(60);
    expect(stateOf("y5079k_abecatgo")).toBe("GO");
  });

  it("distribui as 64 vagas e as 102 da copa, sem clube da Série A nas dos estados", () => {
    // The 13 championships the catalogue may not have yet arrive late, as in the game.
    const missing = FEDERATIONS.filter((f) => !LEAGUES.some((l) => l.id === f.leagueId));
    for (const { leagueId, uf } of missing) {
      const clubs = Array.from({ length: 8 }, (_, i) => {
        const club = {
          ...CLUBS["fla"]!,
          id: `${leagueId}_t${i}`,
          name: `${uf} ${i}`,
          league: leagueId,
        };
        delete club.sourceTeamId;
        return (CLUBS[club.id] = club);
      });
      LEAGUES.push({ id: leagueId, name: `Estadual ${uf}`, country: "Brasil", flag: "", clubs });
    }
    const { entries, move } = turn(start("y5079a"));
    const places = entries.filter((e) => e.competitionId === SERIE_D_ENTRY);
    expect(places).toHaveLength(64);
    const higher = ["bra", "bra2", "bra3"].flatMap((id) => move.leagueClubs[id]!);
    for (const { clubId } of places)
      expect(
        higher.some((id) => sameClub(id, clubId)),
        clubId,
      ).toBe(false);
    const cup = entries.filter((e) => e.competitionId === "national:Brasil");
    expect(cup).toHaveLength(20 + 102);
    for (const f of FEDERATIONS) {
      const own = (list: typeof entries) => list.filter((e) => stateOf(e.clubId) === f.uf).length;
      expect(own(places), f.uf).toBe(f.serieD);
    }
    for (const league of LEAGUES.splice(LEAGUES.length - missing.length))
      for (const club of league.clubs) delete CLUBS[club.id];
    // Until then a state gives what its clubs in the national divisions can fill.
    const early = turn(start("y5079a")).entries.filter((e) => e.competitionId === SERIE_D_ENTRY);
    for (const f of FEDERATIONS)
      expect(early.filter((e) => stateOf(e.clubId) === f.uf).length, f.uf).toBeGreaterThan(0);
  });
});

describe("grupos da Série D refeitos a cada ano", () => {
  it("respeita o teto de três clubes por estado mesmo com estados inchados", () => {
    const all = FEDERATIONS.flatMap((f) => [
      ...f.clubs,
      ...SERIE_D_IDS.flatMap((id) => getLeague(id).clubs.map((c) => c.id)).filter(
        (id) => stateOf(id) === f.uf,
      ),
    ]);
    // Every window of 96 over the ordered country, so each state is the crowded one in turn.
    for (let from = 0; from + 96 <= all.length; from += 5) {
      const clubs = all.slice(from, from + 96);
      const groups = drawSerieDGroups(clubs);
      expect(groups.map((g) => g.length)).toEqual(Array(16).fill(6));
      expect(new Set(groups.flat())).toEqual(new Set(clubs));
      expect(Math.max(...groups.map(states)), `janela ${from}`).toBeLessThanOrEqual(3);
      expect(drawSerieDGroups([...clubs].reverse())).toEqual(groups);
    }
  });

  it("dez temporadas: 96 clubes, 16 grupos de 6, ninguém em dois lugares", () => {
    let state = start("y5079k");
    for (let season = 1; season <= 10; season++) {
      const { next, move } = turn(state);
      expect(turn(state).next).toEqual(next);
      const groups = SERIE_D_IDS.map((id) => next.leagueClubs[id]!);
      expect(groups.map((g) => g.length)).toEqual(Array(16).fill(6));
      expect(Math.max(...groups.map(states))).toBeLessThanOrEqual(3);
      const clubs = NATIONALS.flatMap((id) => next.leagueClubs[id]!);
      expect(clubs).toHaveLength(136 + Math.min(28, 20 + 4 * season));
      for (const [i, id] of clubs.entries())
        expect(
          clubs.findIndex((other) => sameClub(other, id)),
          `${CLUBS[id]!.name}, temporada ${season}`,
        ).toBe(i);
      // Who reached the third phase and did not go up has a place.
      const third = move.knockouts["bra-serie-d"]!.ties.filter(
        (t) => t.stage === "d-b" && !move.promoted.includes(t.winner),
      ).map((t) => t.winner);
      for (const id of third) expect(groups.flat()).toContain(id);
      expect(next.leagueClubs[next.leagueId]).toContain(state.clubId);
      state = {
        ...state,
        season: season + 1,
        leagueId: next.leagueId,
        leagueClubs: next.leagueClubs,
      };
    }
  });

  it("o clube do jogador muda de grupo com a carreira, e só volta ao estadual de onde veio", () => {
    const state = start("y5079k");
    const { next } = turn(state);
    expect(next.leagueClubs[next.leagueId]).toContain(state.clubId);
    const last = getLeague("y5079k").clubs[5]!.id;
    const rows = getLeague("y5079k").clubs.map((c, i) => ({
      clubId: c.id,
      p: 10,
      w: 10 - i,
      d: 0,
      l: i,
      gf: 10 - i,
      ga: i,
      pts: 30 - 3 * i,
    }));
    const tables = { ...seasonTables(state, rows), y5079k: rows };
    const close = (extra: Partial<CareerState>) =>
      applyRegionalEntries({ ...state, clubId: last, ...extra }, {}, [], tables);
    expect(SERIE_D_IDS).toContain(close({}).leagueId);
    expect(SERIE_D_IDS).toContain(close({ regionalLeagueId: "x5774" }).leagueId);
  });
});
