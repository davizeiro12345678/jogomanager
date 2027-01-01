import { describe, expect, it } from "vitest";
import { evaluateAchievements } from "@/game/achievements";
import { initCareer } from "@/game/career";
import { CLUBS } from "@/game/data/leagues";
import { loadMoreLeagues } from "@/game/data/more-leagues";
import { earnedAchievements } from "./earned-achievements";
import { isOnlineClub } from "./online-clubs";

describe("clubs of a match against another person", () => {
  it("leaves out the late leagues, even in a server that already loaded them", async () => {
    expect(isOnlineClub(CLUBS, "fla")).toBe(true);
    await loadMoreLeagues();
    expect(CLUBS["x5767_154161"]).toBeDefined();
    expect(isOnlineClub(CLUBS, "x5767_154161")).toBe(false);
    // A big club that also plays a state championship is still offered.
    for (const id of ["fla", "bot", "pal", "gre"]) expect(isOnlineClub(CLUBS, id)).toBe(true);
    expect(isOnlineClub(CLUBS, "toString")).toBe(false);
  });
});

describe("achievements of an attested save", () => {
  const start = initCareer("bra", "fla", "Teste");
  const forged = {
    ...start,
    // The calendar of another version, and a past that a first week cannot have.
    fixtures: start.fixtures.slice(1),
    pressure: 100,
    managerHistory: Array.from({ length: 9 }, (_, i) => ({ clubId: "flu", from: i, to: i + 1 })),
    records: { biggestSigning: { name: "X", amount: 500, season: 1 } },
  } as unknown as typeof start;

  it("gives a start nothing for what it claims", () => {
    expect(earnedAchievements(forged)).toEqual(evaluateAchievements(start));
  });

  it("keeps reading the progress of a career that went on", () => {
    const later = { ...start, round: 9, results: [{ round: 1 }], trophies: ["Brasileirão"] };
    expect(earnedAchievements(later as unknown as typeof start)).toEqual(
      evaluateAchievements({ ...later, achievements: [] } as unknown as typeof start),
    );
  });
});
