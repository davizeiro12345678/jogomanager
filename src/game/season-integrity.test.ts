import { describe, expect, it } from "vitest";
import { checkSeasonIntegrity } from "./season-integrity";
import { generateFixtures } from "./season";
import { getLeague } from "./data/leagues";
import { retireChance } from "./regen";
import type { Player, TableRow } from "./types";

describe("checagem de temporada", () => {
  it("calendário gerado é consistente e a tabela correta passa", () => {
    const ids = getLeague("bra").clubs.map((c) => c.id);
    const fixtures = generateFixtures("bra", "seed-1");
    const games = (ids.length - 1) * 2;
    const table: TableRow[] = ids.map((clubId) => ({
      clubId,
      p: games,
      w: games,
      d: 0,
      l: 0,
      gf: 0,
      ga: 0,
      pts: games * 3,
    }));
    expect(checkSeasonIntegrity({ clubIds: ids, fixtures, table })).toEqual([]);
  });
  it("alterna casa e fora em vez de deixar um clube o turno inteiro do mesmo lado", () => {
    for (const size of [10, 19, 20, 24]) {
      const ids = Array.from({ length: size }, (_, i) => `c${i}`);
      const fixtures = generateFixtures("bra", `lado-${size}`, ids);
      for (const id of ids) {
        const home = fixtures
          .filter((f) => f.home === id || f.away === id)
          .map((f) => f.home === id);
        expect(home.filter(Boolean)).toHaveLength(size - 1);
        let run = 0;
        let longest = 0;
        home.forEach((here, i) => {
          run = here === home[i - 1] ? run + 1 : 1;
          longest = Math.max(longest, run);
        });
        expect(longest, `${size} clubes, ${id}`).toBeLessThanOrEqual(4);
      }
    }
  });
  it("aponta pontos errados, jogos faltando e competição sem campeão", () => {
    const issues = checkSeasonIntegrity({
      clubIds: ["a", "b"],
      fixtures: [],
      table: [{ clubId: "a", p: 1, w: 1, d: 0, l: 0, gf: 1, ga: 0, pts: 1 }],
      cups: [{ name: "Copa", winner: null } as never],
    });
    expect(issues.some((i) => i.includes("pontos"))).toBe(true);
    expect(issues.some((i) => i.includes("jogou"))).toBe(true);
    expect(issues.some((i) => i.includes("sem campeão"))).toBe(true);
  });

  it("detecta clubes ausentes e duplicados na tabela", () => {
    const clubs = ["a", "b"];
    const row = (clubId: string): TableRow => ({
      clubId,
      p: 2,
      w: 2,
      d: 0,
      l: 0,
      gf: 2,
      ga: 0,
      pts: 6,
    });

    expect(checkSeasonIntegrity({ clubIds: clubs, fixtures: [], table: [row("a")] })).toContain(
      "Clube ausente na tabela: b",
    );
    expect(
      checkSeasonIntegrity({ clubIds: clubs, fixtures: [], table: [row("a"), row("a"), row("b")] }),
    ).toContain("Clube duplicado na tabela: a");
  });
});

describe("aposentadoria", () => {
  const p = (age: number, extra: Partial<Player> = {}) =>
    ({ age, pos: "MF", physical: 75, ovr: 75, injuryWeeks: 0, ...extra }) as Player;
  it("jovem não se aposenta, 41 anos sempre", () => {
    expect(retireChance(p(25))).toBe(0);
    expect(retireChance(p(41))).toBe(1);
  });
  it("goleiro dura mais que meia", () => {
    expect(retireChance(p(34, { pos: "GK" }))).toBeLessThan(retireChance(p(34)));
  });
});
