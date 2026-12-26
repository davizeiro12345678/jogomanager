import { afterEach, describe, expect, it } from "vitest";
import { initCareer } from "./career";
import {
  countryOfClub,
  leagueQualificationPreview,
  sameClub,
  topLeague,
} from "./competition-season";
import { CLUBS, LEAGUES } from "./data/leagues";
import { computeTable } from "./season";

const factory = LEAGUES.length;
afterEach(() => {
  LEAGUES.length = factory;
});

const cup = (id: string, country: string, clubs: string[]) => ({
  id,
  name: id,
  country,
  flag: "",
  clubs: clubs.map((club) => CLUBS[club]!),
});

describe("competition catalog", () => {
  it("keeps the factory countries and top divisions", () => {
    const last = new Map<string, string>();
    const top = new Map<string, string>();
    for (const league of LEAGUES) {
      if (!top.has(league.country)) top.set(league.country, league.id);
      for (const club of league.clubs) last.set(club.id, league.country);
    }
    expect([...last].filter(([id, country]) => countryOfClub(id) !== country)).toEqual([]);
    expect([...top].filter(([country, id]) => topLeague(country)?.id !== id)).toEqual([]);
  });

  it("is not moved by a cup the user creates", () => {
    const career = initCareer("bra", "fla", "Teste");
    const table = computeTable(career);
    const before = leagueQualificationPreview(career, table);
    LEAGUES.push(cup("custom-copa", "Personalizado", ["fla", "pal", "bot", "cru", "sao"]));
    expect(countryOfClub("fla")).toBe("Brasil");
    expect(leagueQualificationPreview(career, table)).toEqual(before);
    // A career may be played inside the cup, so its new country still has a top division.
    expect(topLeague("Personalizado")?.id).toBe("custom-copa");
  });

  it("knows a league added after the first question", () => {
    expect(topLeague("Atlantis")).toBeUndefined();
    LEAGUES.push(cup("atl", "Atlantis", ["fla", "pal"]));
    expect(topLeague("Atlantis")?.id).toBe("atl");
  });

  it("compares a renamed club by its new name", () => {
    const [a, b] = ["fla", "pal"].map((id) => CLUBS[id]!) as [
      (typeof CLUBS)[string],
      (typeof CLUBS)[string],
    ];
    expect(sameClub(a.id, b.id)).toBe(false);
    const name = b.name;
    b.name = a.name;
    try {
      expect(sameClub(a.id, b.id)).toBe(true);
    } finally {
      b.name = name;
    }
  });
});
