import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MoreLeague } from "./more-leagues-install";

const pack: MoreLeague[] = [
  [
    "zz1",
    "Liga de teste",
    "Quirguistão",
    "🇰🇬",
    "2026",
    "https://example.org",
    [54, 62],
    "zz1_1|Primeiro|900001;zz1_2|Segundo|900002;fla;por2_aro",
  ],
];
const load = vi.fn(() => ({
  MORE_LEAGUES: pack,
  MORE_NAME_POOLS: [["zz1", ["Azamat", "Asanov"]]],
}));

beforeEach(() => {
  vi.resetModules();
  load.mockClear();
  vi.doMock("./more-leagues.generated", load);
});

describe("leagues that arrive after the first download", () => {
  it("enter once, right after the bundled ones, whatever arrived before them", async () => {
    const [{ LEAGUES, BUNDLED_LEAGUES, CLUBS, getLeague }, more] = await Promise.all([
      import("./leagues"),
      import("./more-leagues"),
    ]);
    const size = BUNDLED_LEAGUES.length;
    LEAGUES.push({ id: "custom-x", name: "Minha copa", country: "Brasil", flag: "🏆", clubs: [] });
    expect(more.moreLeaguesReady()).toBe(false);
    expect(LEAGUES.some((league) => league.id === "zz1")).toBe(false);
    await Promise.all([more.loadMoreLeagues(), more.loadMoreLeagues()]);
    await more.loadMoreLeagues();
    expect(more.moreLeaguesReady()).toBe(true);
    expect(LEAGUES.map((league) => league.id).slice(size)).toEqual(["zz1", "custom-x"]);
    expect(getLeague("zz1").clubs.map((club) => club.name)).toEqual([
      "Primeiro",
      "Segundo",
      "Flamengo",
      CLUBS["por2_aro"]!.name,
    ]);
    // A club of a bundled league stays the same one, in its own league.
    expect(getLeague("zz1").clubs[2]).toBe(CLUBS["fla"]);
    expect(CLUBS["fla"]?.league).toBe("bra");
    for (const id of ["zz1_1", "zz1_2"]) {
      expect(CLUBS[id]?.strength).toBeGreaterThanOrEqual(54);
      expect(CLUBS[id]?.strength).toBeLessThanOrEqual(62);
      expect(CLUBS[id]?.primary).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("gives their athletes the names of their own country", async () => {
    const [{ poolForLeague }, more] = await Promise.all([
      import("./names"),
      import("./more-leagues"),
    ]);
    await more.loadMoreLeagues();
    expect(poolForLeague("zz1")).toEqual({ first: ["Azamat"], last: ["Asanov"] });
  });

  it("can be asked again after the download fails", async () => {
    vi.doMock("./more-leagues-install", () => {
      throw new Error("sem internet");
    });
    const more = await import("./more-leagues");
    await expect(more.loadMoreLeagues()).rejects.toThrow();
    expect(more.moreLeaguesReady()).toBe(false);
    vi.doUnmock("./more-leagues-install");
    vi.doMock("./more-leagues-install", () => ({ installMoreLeagues: () => true }));
    vi.resetModules();
    const again = await import("./more-leagues");
    await expect(again.loadMoreLeagues()).resolves.toBeUndefined();
    expect(again.moreLeaguesReady()).toBe(true);
  });
});
