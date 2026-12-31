import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { confederationFor } from "./competition-regulations";
import { promotionRule } from "./promotion-rules";
import { CLUBS, getLeague, LEAGUES } from "./data/leagues";
import { applyPyramid, pyramidTiers, pyramidZones, TIERS } from "./pyramid";
import { leagueCapacity, leagueClubIds } from "./league-clubs";
import { simulateDivisionTable } from "./standings";
import type { CareerState, League } from "./types";

const before = new Set(LEAGUES.map((l) => l.id));
/** Leagues of the new pack that this catalogue does not have yet arrive late, as in the game. */
const missing = TIERS.flatMap((tiers) =>
  tiers.flatMap((tier) => tier.filter((id) => !before.has(id)).map((id) => ({ id, tiers }))),
);
const added: string[] = [];
beforeAll(() => {
  // The links are asked about first, so a frozen list would not see what comes later.
  for (const { id } of missing) expect(pyramidTiers(id), id).toBeUndefined();
  for (const { id, tiers } of missing) {
    const known = tiers.flat().find((other) => before.has(other));
    const league: League = {
      id,
      name: id,
      country: known ? getLeague(known).country : `País ${tiers[0]![0]}`,
      flag: "",
      clubs: Array.from({ length: 12 }, (_, i) => {
        const club = {
          ...CLUBS["fla"]!,
          id: `${id}_c${i}`,
          name: `${id} Clube ${i + 10}`,
          league: id,
        };
        delete club.sourceTeamId;
        CLUBS[club.id] = club;
        added.push(club.id);
        return club;
      }),
    };
    LEAGUES.push(league);
  }
});
afterAll(() => {
  LEAGUES.splice(LEAGUES.length - missing.length, missing.length);
  for (const id of added) delete CLUBS[id];
});

describe("ligações entre as divisões de cada país", () => {
  it("liga toda liga que chega depois, no nível certo", () => {
    for (const tiers of TIERS)
      for (const [level, tier] of tiers.entries())
        for (const id of tier) expect(pyramidTiers(id)?.[level], id).toContain(id);
    expect(new Set(TIERS.flat(2)).size).toBe(TIERS.flat(2).length);
  });

  it.each(TIERS.map((tiers) => [tiers[0]![0]!, tiers] as const))(
    "%s: dez temporadas sem perder, repetir nem inchar",
    (top, tiers) => {
      const ids = tiers.flat();
      let state = { leagueId: top, clubId: "", season: 1, fixtures: [] } as never as CareerState;
      const all = [...new Set(ids.flatMap((id) => leagueClubIds(state, id)))].sort();
      const reached = new Set<string>();
      for (let season = 1; season <= 10; season++) {
        const table = simulateDivisionTable(
          leagueClubIds(state, top),
          getLeague(top).country,
          `t-${season}`,
        );
        const move = applyPyramid(state, table)!;
        for (const m of move.movements) reached.add(m.to);
        for (const id of ids)
          // Série C grows by the regulation; the groups of Série D give those clubs away.
          if (!id.startsWith("y5079"))
            expect(move.leagueClubs[id]!.length, `${id} ${season}`).toBe(
              leagueCapacity(id, 2026 + season),
            );
        const clubs = ids.flatMap((id) => move.leagueClubs[id]!);
        expect(new Set(clubs).size).toBe(clubs.length);
        expect([...clubs].sort()).toEqual(all);
        state = { ...state, season: season + 1, leagueClubs: move.leagueClubs };
      }
      // Every division but the last one received somebody from below.
      for (const tier of tiers.slice(0, -1))
        expect(
          tier.some((id) => reached.has(id)),
          tier[0],
        ).toBe(true);
    },
  );

  it("não deixa subir time B, C, de base ou reserva, e não confunde nomes parecidos", () => {
    const state = { leagueId: "ned", clubId: "", season: 1, fixtures: [] } as never as CareerState;
    const reserves = leagueClubIds(state, "ned2").filter((id) => /^Jong /.test(CLUBS[id]!.name));
    expect(reserves.length).toBeGreaterThan(2);
    const others = leagueClubIds(state, "ned2").filter((id) => !reserves.includes(id));
    const rows = [...reserves, ...others].map((clubId) => ({ clubId }) as never);
    const move = applyPyramid(state, [], undefined, { ned2: rows })!;
    expect(move.promoted.filter((id) => reserves.includes(id))).toEqual([]);
    expect(move.movements.find((m) => m.to === "ned")!.promoted.slice(0, 2)).toEqual(
      others.slice(0, 2),
    );
  });

  it("marca na tabela as vagas de cada regulamento", () => {
    const count = (id: string, size: number) => {
      const zones = pyramidZones(id, size);
      return ["acesso", "playoff", "rebaixamento"].map((z) => zones.filter((x) => x === z).length);
    };
    // Czechia: one goes down and the two above it defend their place.
    expect(count("cze", 16)).toEqual([0, 2, 1]);
    expect(pyramidZones("cze", 16).slice(-3)).toEqual(["playoff", "playoff", "rebaixamento"]);
    expect(count("x4952", 16)).toEqual([1, 1, 1]);
    // Belgium: the leader goes up, four play for the other place and two go down above.
    expect(count("x4623", 16)[0]).toBe(1);
    expect(count("x4623", 16)[1]).toBe(4);
    expect(pyramidZones("bel", 18).slice(-2)).toEqual(["rebaixamento", "rebaixamento"]);
    expect(promotionRule("chi")).toMatchObject({ direct: 1, playoff: 1, candidates: 7 });
    expect(promotionRule("kor", 2026).direct).toBe(2);
    expect(promotionRule("kor", 2027)).toMatchObject({ direct: 1, againstUpper: true });
  });

  it("dá confederação aos países novos", () => {
    const countries = {
      UEFA: ["Irlanda do Norte", "Kosovo", "Moldávia", "Luxemburgo", "Gibraltar", "San Marino"],
      AFC: ["Bahrein", "Quirguistão"],
      CAF: ["Tanzânia", "Botsuana"],
      CONCACAF: ["Nicarágua"],
    };
    for (const [confederation, names] of Object.entries(countries))
      for (const name of names) expect(confederationFor(name), name).toBe(confederation);
  });
});
