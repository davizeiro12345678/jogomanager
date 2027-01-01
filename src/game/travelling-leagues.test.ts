import { afterEach, describe, expect, it, vi } from "vitest";
import type { League } from "./types";

/** Page and worker each load their own copy of the game. */
async function side() {
  vi.resetModules();
  const [data, career, travelling, season] = await Promise.all([
    import("./data/leagues"),
    import("./career"),
    import("./travelling-leagues"),
    import("./season"),
  ]);
  return { ...data, ...career, ...travelling, ...season };
}

const imported: League = {
  id: "af423",
  name: "Liga importada",
  country: "Burkina Faso",
  flag: "🇧🇫",
  clubs: Array.from({ length: 6 }, (_, i) => ({
    id: `af_b${i}`,
    name: `Clube ${i}`,
    short: `C${i}`,
    league: "af423",
    primary: "#112233",
    secondary: "#ffffff",
    strength: 55 + i,
  })),
};

afterEach(() => vi.resetModules());

describe("a league the worker does not ship", () => {
  it("travels with the career, so the worker plays the same round as the page", async () => {
    const page = await side();
    page.installTravellingLeagues([imported]);
    const start = page.initCareer("af423", "af_b2", "Treinador");
    const sent = structuredClone({ career: start, leagues: page.travellingLeagues(start) });
    expect(sent.leagues.map((league) => league.id)).toEqual(["af423"]);
    const play = (game: typeof page) =>
      game.advanceRound(
        structuredClone(sent.career),
        game.nextFixture(sent.career) ? { hg: 1, ag: 0 } : null,
        [],
        "Liga",
        0,
      );
    const onPage = play(page);

    const worker = await side();
    expect(worker.getLeague("af423").id).toBe("bra");
    expect(play(worker)).not.toEqual(onPage);
    worker.installTravellingLeagues(sent.leagues);
    worker.installTravellingLeagues(sent.leagues);
    expect(worker.LEAGUES.filter((league) => league.id === "af423")).toHaveLength(1);
    expect(play(worker)).toEqual(onPage);
  });

  it("registers nothing under a name every object has", async () => {
    const worker = await side();
    const before = Object.getPrototypeOf(worker.CLUBS);
    for (const id of ["__proto__", "constructor", "toString"])
      worker.installTravellingLeagues([
        { ...imported, clubs: [...imported.clubs, { ...imported.clubs[0]!, id }] },
      ]);
    expect(Object.getPrototypeOf(worker.CLUBS)).toBe(before);
    expect(Object.hasOwn(worker.CLUBS, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>)["strength"]).toBeUndefined();
    expect(worker.getLeague("af423").clubs).toHaveLength(6);
  });

  it("adds nothing to the message for the leagues the game ships", async () => {
    const page = await side();
    expect(page.travellingLeagues(page.initCareer("bra", "fla", "Treinador"))).toEqual([]);
  });
});
