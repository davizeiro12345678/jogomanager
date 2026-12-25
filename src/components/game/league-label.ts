import type { League } from "@/game/types";

/** The home nations have a flag but no country code of their own. */
const NATIONS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  Inglaterra: { en: "England", es: "Inglaterra" },
  Escócia: { en: "Scotland", es: "Escocia" },
  "País de Gales": { en: "Wales", es: "Gales" },
};

/** The league's country in the reader's language, read from its flag. */
export function leagueCountry(league: Pick<League, "country" | "flag">, locale: string): string {
  if (locale.startsWith("pt")) return league.country;
  const code = [...league.flag]
    .map((letter) => (letter.codePointAt(0) ?? 0) - 0x1f1e6)
    .filter((letter) => letter >= 0 && letter < 26)
    .map((letter) => String.fromCharCode(letter + 65))
    .join("");
  if (code.length !== 2) return NATIONS[league.country]?.[locale] ?? league.country;
  return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? league.country;
}

/** Six countries have a "Serie A" or a "Premier League": the name alone is not enough. */
export function leagueLabel(
  league: Pick<League, "name" | "country" | "flag">,
  locale: string,
): string {
  return `${league.name} · ${leagueCountry(league, locale)}`;
}
