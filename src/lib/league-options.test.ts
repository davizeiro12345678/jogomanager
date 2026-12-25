import { describe, expect, it } from "vitest";
import { LEAGUES } from "@/game/data/leagues";
import { QUICK_MATCH_LEAGUE_DIRECTORY } from "@/game/data/quick-match-catalog";
import { isWomensLeague, leagueCountry, leagueName, leagueOptionGroups } from "./league-options";

const league = (id: string) => LEAGUES.find((entry) => entry.id === id)!;
const imported = (name: string, country: string, flag = "") => ({ id: "db1", name, country, flag });

describe("league lists", () => {
  it("never shows two leagues with the same text, in any language", () => {
    for (const lang of ["pt-BR", "en", "es", "ar"] as const) {
      const labels = leagueOptionGroups(LEAGUES, lang).flatMap((group) =>
        group.leagues.map((entry) => entry.label),
      );
      expect(labels).toHaveLength(LEAGUES.length);
      expect(labels.filter((label, at) => labels.indexOf(label) !== at)).toEqual([]);
    }
  });

  it("puts the country beside every name", () => {
    const [men] = leagueOptionGroups(LEAGUES, "pt-BR");
    const labels = men!.leagues.map((entry) => entry.label);
    expect(labels[0]).toBe("Brasil · Brasileirão Série A");
    expect(labels).toContain("Inglaterra · Premier League");
    expect(labels).toContain("Gana · Premier League");
    expect(labels).toContain("Uruguai · Primera División");
  });

  it("keeps women's leagues in a group of their own", () => {
    const [men, women] = leagueOptionGroups(LEAGUES, "pt-BR");
    expect([men!.label, women!.label]).toEqual(["Ligas masculinas", "Ligas femininas"]);
    expect(women!.leagues.map((entry) => entry.id).sort()).toEqual([
      "x5202",
      "x5203",
      "x5206",
      "x5208",
      "x5209",
    ]);
    // The clubs of a women's league carry it in their names; no other league does.
    const byClubs = LEAGUES.filter(
      (entry) =>
        entry.clubs.filter((club) => /Women|Femeni|F[ée]minin/i.test(club.name)).length >
        entry.clubs.length / 2,
    );
    expect(byClubs.every(isWomensLeague)).toBe(true);
    for (const name of [
      "FA WSL",
      "Frauen Bundesliga",
      "Primera División Femenina",
      "Serie A Women",
    ])
      expect(isWomensLeague(imported(name, "World"))).toBe(true);
    expect(isWomensLeague(imported("Division 1", "France"))).toBe(false);
  });

  it("speaks one language at a time", () => {
    expect(leagueCountry(league("eng"), "en")).toBe("England");
    expect(leagueCountry(league("ger"), "es")).toBe("Alemania");
    expect(leagueCountry(league("ger"), "ja")).toBe("Germany");
    // The imported catalogue names countries in English.
    expect(leagueCountry(imported("Primera", "Paraguay", "🇵🇾"), "pt-BR")).toBe("Paraguai");
    expect(leagueCountry(imported("Premiership", "Northern Ireland"), "pt-BR")).toBe(
      "Irlanda do Norte",
    );
    expect(leagueCountry(imported("Friendlies", "World"), "pt-BR")).toBe("Internacional");
    // The country is already beside the name, so it is not said again inside it.
    expect(leagueName(league("egy").name, "en")).toBe("Premier League");
    expect(leagueName(league("x4632").name, "pt-BR")).toBe("2nd Division");
    expect(leagueName(league("x5868").name, "pt-BR")).toBe("3 Lig Grupo 1");
    expect(leagueName(league("y5088").name, "en")).toBe("Primera Federación Group 2");
  });

  it("does the same for the small directory of the quick match", () => {
    const groups = leagueOptionGroups(QUICK_MATCH_LEAGUE_DIRECTORY, "pt-BR");
    expect(groups.map((group) => group.leagues.length)).toEqual([
      QUICK_MATCH_LEAGUE_DIRECTORY.length - 5,
      5,
    ]);
  });
});
