import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initCareer } from "@/game/career";
import { LEAGUES } from "@/game/data/leagues";
import type { CareerState, League } from "@/game/types";
import { competitionMessages } from "@/i18n/competition-messages";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import { CompetitionRules } from "./CompetitionRules";

type Choose = (event: { target: { value: string } }) => void;
const screen = vi.hoisted(() => ({
  /** What the reader chose, kept between two renders as the browser would. */
  chosen: undefined as unknown,
  lists: [] as { value: string; onChange: Choose; markup: string }[],
}));
vi.mock("react", async (load) => ({
  ...(await load<typeof import("react")>()),
  useState: (first: unknown) => [
    screen.chosen ?? first,
    (next: unknown) => void (screen.chosen = next),
  ],
}));
vi.mock("@/components/ui/native-select", async () => {
  const { createElement: h, Fragment } = await import("react");
  const { renderToStaticMarkup: write } = await import("react-dom/server");
  return {
    NativeSelect: (list: { value: string; onChange: Choose; children: ReactNode }) => {
      screen.lists.push({ ...list, markup: write(h(Fragment, null, list.children)) });
      return null;
    },
  };
});

const added = (id: string, country: string, flag: string): League => ({
  id,
  name: `Liga de ${country}`,
  country,
  flag,
  clubs: LEAGUES[0]!.clubs.slice(0, 2),
});
const career = (leagueId = "bra") => ({
  ...initCareer("bra", LEAGUES.find((l) => l.id === "bra")!.clubs[0]!.id, "Teste"),
  leagueId,
});
function open(state: CareerState, lang: Lang = "pt-BR") {
  screen.lists = [];
  const html = renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      createElement(CompetitionRules, { career: state }),
    ),
  );
  const [countries, leagues] = screen.lists;
  return {
    text: html
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x27;/g, "'")
      .replace(/\s+/g, " "),
    countries: countries!,
    leagues: leagues!,
  };
}
/** Picks a country by the name the reader sees, then draws the screen again. */
function pick(state: CareerState, country: string, lang?: Lang) {
  const { countries } = open(state, lang);
  const value = new RegExp(`<option value="([^"]*)"[^>]*>${country}</option>`).exec(
    countries.markup,
  )?.[1];
  expect(value, country).toBeDefined();
  countries.onChange({ target: { value: value! } });
  return open(state, lang);
}

const bundled = LEAGUES.length;
beforeEach(() => void (screen.chosen = undefined));
afterEach(() => void LEAGUES.splice(bundled));

describe("competition rules: choosing a country", () => {
  it("opens for a career in a league that was added after this module loaded", () => {
    // db-catalog.ts and customData.ts do this once the page is already running.
    LEAGUES.push(added("custom-ilha", "Ilha do Tesouro", "🏆"));
    const { countries, leagues } = open(career("custom-ilha"));
    expect(leagues.value).toBe("custom-ilha");
    expect(countries.markup).toContain(`<option value="${countries.value}">Ilha do Tesouro<`);
  });

  it.each([
    ["Inglaterra", "eng"],
    ["Brasil", "bra"],
    ["Espanha", "esp"],
  ])("choosing %s opens its first division", (country, league) => {
    expect(pick(career(league === "bra" ? "eng" : "bra"), country).leagues.value).toBe(league);
  });

  it("opens the first league listed for every country", () => {
    const first = new Map<string, string>();
    for (const l of LEAGUES) if (!first.has(l.country)) first.set(l.country, l.id);
    for (const [country, league] of first) {
      screen.chosen = undefined;
      expect(pick(career(), country).leagues.value, country).toBe(league);
    }
  });

  it("lists a country once when the catalogue names it in English", () => {
    LEAGUES.push(added("db-eng", "England", "🏴"));
    const { countries, leagues } = open(career("db-eng"));
    expect(countries.markup.match(/>Inglaterra</g)).toHaveLength(1);
    expect(countries.markup).not.toContain(">England<");
    // The league joins the others of the same country, and stays the one open.
    expect(leagues.value).toBe("db-eng");
    expect(leagues.markup).toContain('value="eng"');
    expect(leagues.markup).toContain('value="db-eng"');
  });

  it("keeps the country's own name after a custom cup is added to it", () => {
    LEAGUES.push(added("custom-copa", "Brasil", "🏆"));
    expect(open(career(), "en").countries.markup).toContain(">Brazil<");
  });
});

describe("competition rules: continental places", () => {
  it.each([
    ["eng", ["Champions League: 5", "Europa League: 2", "Conference League"]],
    ["bra", ["Copa Libertadores: 7", "Copa Sul-Americana: 6"]],
  ])("names each tournament and its places for %s", (league, parts) => {
    const { text } = open(career(league));
    for (const part of parts) expect(text).toContain(part);
  });

  it.each(["pt-BR", "en", "es"] as const)("explains every confederation in %s", (lang) => {
    const words = competitionMessages(lang);
    for (const [confederation, country, flag] of [
      ["UEFA", "Inglaterra", "🏴"],
      ["CONMEBOL", "Brasil", "🇧🇷"],
      ["CONCACAF", "México", "🇲🇽"],
      ["CAF", "Egito", "🇪🇬"],
      ["AFC", "Japão", "🇯🇵"],
      ["OFC", "Nova Zelândia", "🇳🇿"],
    ] as const) {
      const id = `custom-${confederation}`;
      LEAGUES.push(added(id, country, flag));
      const { text } = open(career(id), lang);
      expect(text, country).toContain(words[confederation]);
      expect(text, country).not.toMatch(/\{\w+\}|undefined/);
    }
  });

  it("promises no place to a suspended country", () => {
    LEAGUES.push(added("custom-rus", "Rússia", "🇷🇺"));
    const { text } = open(career("custom-rus"));
    expect(text).toContain("fora dos torneios continentais");
    expect(text).not.toContain("Conference League");
  });
});
