import { describe, expect, it } from "vitest";

import { drawStep, formatFor, resolvePostSeason, settleTie } from "./competition-format";
import { SERIE_D_IDS } from "./data/serie-d";
import { applyPyramid } from "./pyramid";
import { leagueClubIds } from "./league-clubs";
import { simulateDivisionTable } from "./standings";
import type { CareerState, PostSeasonTie, TableRow } from "./types";

const format = formatFor("y5079a")!;
/** Groups whose clubs carry their own place: "A3:2" is the runner-up of A3. */
const groups: Record<string, TableRow[]> = Object.fromEntries(
  SERIE_D_IDS.map((id, g) => [
    id,
    Array.from({ length: 6 }, (_, i) => ({
      clubId: `A${g + 1}:${i + 1}`,
      p: 10,
      w: 6 - i,
      d: 0,
      l: 4 + i,
      gf: 20 - i,
      ga: 10,
      pts: (6 - i) * 3,
    })),
  ]),
);
/** The first club of each match decides at home and wins by one goal. */
const play = (step: number, ties: PostSeasonTie[]) => [
  ...ties,
  ...drawStep(format, groups, ties, step).map((pair) =>
    settleTie(pair, { hg: 0, ag: 1 }, { hg: 0, ag: 0 }, 1),
  ),
];
const real = Object.fromEntries(
  SERIE_D_IDS.map((id) => [
    id,
    simulateDivisionTable(leagueClubIds({} as CareerState, id), "Brasil", `season-1-${id}`),
  ]),
);

describe("Série D, Anexo B do regulamento da CBF", () => {
  it("cruza os grupos vizinhos como no regulamento, com a volta em casa do primeiro", () => {
    const annex = [
      ["A1:1", "A2:4"],
      ["A2:2", "A1:3"],
      ["A2:1", "A1:4"],
      ["A1:2", "A2:3"],
      ["A3:1", "A4:4"],
      ["A4:2", "A3:3"],
      ["A4:1", "A3:4"],
      ["A3:2", "A4:3"],
    ];
    const drawn = drawStep(format, groups, [], 0);
    expect(drawn).toHaveLength(32);
    expect(drawn.slice(0, 8).map((t) => [t.away, t.home])).toEqual(annex);
    expect(drawn.slice(28).map((t) => [t.away, t.home])).toEqual([
      ["A15:1", "A16:4"],
      ["A16:2", "A15:3"],
      ["A16:1", "A15:4"],
      ["A15:2", "A16:3"],
    ]);
    expect(new Set(drawn.flatMap((t) => [t.home, t.away])).size).toBe(64);
  });

  it("segue a chave regional na 3ª fase e nas oitavas", () => {
    // Pairs of the annex, by the number of the previous tie.
    const third = [
      [1, 6],
      [2, 5],
      [3, 8],
      [4, 7],
      [9, 14],
      [10, 13],
      [11, 16],
      [12, 15],
      [17, 22],
      [18, 21],
      [19, 24],
      [20, 23],
      [25, 30],
      [26, 29],
      [27, 32],
      [28, 31],
    ];
    const b = play(0, []);
    const c = play(1, b);
    const sorted = (clubs: (string | undefined)[]) => [...clubs].sort();
    expect(c.slice(32).map((t) => sorted([t.home, t.away]))).toEqual(
      third.map(([x, y]) => sorted([b[x! - 1]!.winner, b[y! - 1]!.winner])),
    );
    const d = play(2, c);
    expect(d.slice(48).map((t) => sorted([t.home, t.away]))).toEqual(
      third.slice(0, 8).map(([x, y]) => sorted([c[31 + x!]!.winner, c[31 + y!]!.winner])),
    );
  });

  it("ordena as quartas pela campanha inteira e a repescagem por 1x4 e 2x3", () => {
    const result = resolvePostSeason(format, real, 1)!;
    const at = (id: string) => result.ties.find((t) => t.id === id)!;
    const loser = (id: string) => (at(id).winner === at(id).home ? at(id).away : at(id).home);
    expect(result.ties).toHaveLength(32 + 16 + 8 + 4 + 4 + 1);
    expect([at("F01").home, at("F01").away].sort()).toEqual(
      [at("E01").winner, at("E02").winner].sort(),
    );
    expect([at("G01").home, at("G01").away].sort()).toEqual(
      [at("F01").winner, at("F02").winner].sort(),
    );
    expect([at("F03"), at("F04")].flatMap((t) => [t.home, t.away]).sort()).toEqual(
      ["E01", "E02", "E03", "E04"].map(loser).sort(),
    );
    expect(new Set(result.promoted).size).toBe(6);
    expect(result.promoted).toContain(result.champion);
    expect(result.promoted).toContain(result.runnerUp);
  });

  it("não tem pênaltis na disputa da vaga: sobe a melhor campanha", () => {
    const pair = { id: "F03", stage: "d-po", home: "pior", away: "melhor" };
    const level = [
      { hg: 1, ag: 0 },
      { hg: 1, ag: 0 },
    ] as const;
    expect(settleTie(pair, ...level, 1)).toMatchObject({ winner: "melhor", penalties: false });
    expect(settleTie({ ...pair, stage: "d-qf" }, ...level, 1).penalties).toBe(true);
  });

  it("leva os mesmos seis à Série C e repete o resultado com a mesma semente", () => {
    const state = {
      leagueId: "bra2",
      season: 1,
      clubId: "x",
      fixtures: [],
    } as never as CareerState;
    const once = applyPyramid(state, [], undefined, real)!;
    expect(applyPyramid(state, [], undefined, real)).toEqual(once);
    const result = resolvePostSeason(format, real, 1)!;
    expect(once.knockouts["bra-serie-d"]).toEqual(result);
    expect(
      once.movements
        .filter((m) => m.to === "bra3")
        .flatMap((m) => m.promoted)
        .sort(),
    ).toEqual([...result.promoted].sort());
  });
});
