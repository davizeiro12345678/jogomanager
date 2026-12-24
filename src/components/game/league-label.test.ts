import { describe, expect, it } from "vitest";

import { LEAGUES } from "@/game/data/leagues";
import { leagueCountry, leagueLabel } from "./league-label";

const league = (name: string, country: string) =>
  LEAGUES.find((item) => item.name === name && item.country === country)!;

describe("league names with their country", () => {
  it("tells apart leagues that share a name", () => {
    expect(leagueLabel(league("Premier League", "Inglaterra"), "pt")).toBe(
      "Premier League · Inglaterra",
    );
    const labels = LEAGUES.filter((item) => item.name === "Premier League").map((item) =>
      leagueLabel(item, "pt"),
    );
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("names the country in the reader's language", () => {
    expect(leagueCountry(league("Serie A", "Itália"), "en")).toBe("Italy");
    expect(leagueCountry(league("Bundesliga", "Alemanha"), "es")).toBe("Alemania");
    expect(leagueCountry(league("Premier League", "Inglaterra"), "en")).toBe("England");
  });

  it("has a country for every league in every language", () => {
    for (const locale of ["pt", "en", "es"])
      for (const item of LEAGUES)
        expect(leagueCountry(item, locale), `${item.id} ${locale}`).toMatch(/^\p{Lu}/u);
  });
});
