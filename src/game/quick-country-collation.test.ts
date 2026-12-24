import { afterEach, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { leagueCountry, leagueOptionGroups } from "@/lib/league-options";
import type { Lang } from "@/i18n/locale-identifiers";
import { LEAGUES } from "./data/leagues";
const state = vi.hoisted(() => ({ lang: "pt-BR" }));
vi.mock("@/i18n/provider", () => ({ useT: () => ({ lang: state.lang, t: (key: string) => key }) }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) =>
    createElement("a", { href: to }, children),
}));
import { QuickMatchPage } from "../components/game/QuickMatchPage";
/** The league list as the reader sees it: heading, then its options. */
function leagueList(markup: string): { label: string; options: string[] }[] {
  return [...markup.matchAll(/<optgroup\b[^>]*\blabel="([^"]*)"[^>]*>([\s\S]*?)<\/optgroup>/g)].map(
    ([, label, options]) => ({
      label: label!,
      options: [...options!.matchAll(/<option\b[^>]*>([^<]*)<\/option>/g)].map(
        (match) => match[1]!,
      ),
    }),
  );
}
afterEach(() => vi.restoreAllMocks());
it.each<Lang>(["pt-BR", "en", "es", "ar", "zh-CN"])(
  "lists every league once beside its country without runtime collation (%s)",
  (lang) => {
    state.lang = lang;
    const countries = new Map(LEAGUES.map((league) => [league.id, leagueCountry(league, lang)]));
    // Encode expected labels through the same HTML serializer before observing
    // the real page render; names may contain HTML-significant text.
    const groups = leagueOptionGroups(LEAGUES, lang);
    const expected = leagueList(
      renderToStaticMarkup(
        createElement(
          "select",
          null,
          groups.map(({ label, leagues }) =>
            createElement(
              "optgroup",
              { key: label, label },
              leagues.map((entry) => createElement("option", { key: entry.id }, entry.label)),
            ),
          ),
        ),
      ),
    );
    const legacy = vi.spyOn(String.prototype, "localeCompare"),
      collators = vi.spyOn(Intl, "Collator");
    const actual = leagueList(renderToStaticMarkup(createElement(QuickMatchPage)));
    expect(actual).toHaveLength(2);
    expect(actual).toEqual(expected);
    expect(actual.flatMap((group) => group.options)).toHaveLength(LEAGUES.length);
    for (const { leagues } of groups) {
      expect(
        leagues.every((entry) => entry.label.startsWith(`${countries.get(entry.id)} · `)),
      ).toBe(true);
      // Brazil opens the list and one country never appears in two places.
      const order = leagues.map((entry) => countries.get(entry.id)!);
      expect(order.filter((name, at) => at === 0 || order[at - 1] !== name)).toHaveLength(
        new Set(order).size,
      );
    }
    expect(groups[0]!.leagues[0]!.id).toBe("bra");
    expect(legacy).not.toHaveBeenCalled();
    expect(collators).not.toHaveBeenCalled();
  },
);
