import { countrySearchKey } from "@/game/career-countries";
import { pyramidTiers } from "@/game/pyramid-tiers";
import type { League } from "@/game/types";
import { fillMessage } from "@/i18n/feature-messages";
import { leaguePickerMessages } from "@/i18n/league-picker-messages";
import type { Lang } from "@/i18n/locale-identifiers";
import {
  isWomensLeague,
  leagueCountry,
  leagueName,
  leagueOptionGroups,
} from "@/lib/league-options";

type ListedLeague = Pick<League, "id" | "name" | "country">;
export interface LeagueCountry {
  key: string;
  label: string;
  /** From the first division down; the leagues outside a pyramid and the women's come last. */
  groups: { label: string; leagues: { id: string; label: string }[] }[];
}

/** One in the first division, two in the next; null when promotion does not reach the league. */
const levelOf = (id: string) => {
  const tier = pyramidTiers(id)?.findIndex((ids) => ids.includes(id)) ?? -1;
  return tier < 0 ? null : tier + 1;
};

/** Hundreds of leagues in two short lists: a country, then what is played there. */
export function leaguesByCountry(leagues: readonly ListedLeague[], lang: Lang): LeagueCountry[] {
  const words = leaguePickerMessages(lang);
  const listed = new Map(leagues.map((league) => [league.id, league]));
  const countries = new Map<string, { label: string; ranks: Map<number, ListedLeague[]> }>();
  // The one list decides which leagues are offered and the order of the countries.
  const ids = leagueOptionGroups(leagues, lang).flatMap((group) => group.leagues);
  for (const { id } of ids) {
    const league = listed.get(id)!;
    const label = leagueCountry(league, lang);
    const key = countrySearchKey(label);
    const country = countries.get(key) ?? { label, ranks: new Map() };
    countries.set(key, country);
    const rank = isWomensLeague(league) ? WOMEN : (levelOf(id) ?? OTHERS);
    country.ranks.set(rank, [...(country.ranks.get(rank) ?? []), league]);
  }
  return [...countries].map(([key, { label, ranks }]) => ({
    key,
    label,
    groups: [...ranks]
      .sort(([a], [b]) => a - b)
      .map(([rank, own]) => ({
        label:
          rank === WOMEN
            ? words.women
            : rank === OTHERS
              ? // "Other" than what, where no league has a known division?
                [...ranks.keys()].some((known) => known < OTHERS)
                ? words.others
                : words.only
              : fillMessage(words.level, { n: rank }),
        leagues: own
          .map(({ id, name }) => ({ id, label: leagueName(name, lang) }))
          // The groups of one division: A, B, C, and 2 before 10.
          .sort((a, b) =>
            rank < OTHERS ? a.label.localeCompare(b.label, "pt-BR", { numeric: true }) : 0,
          ),
      })),
  }));
}
const OTHERS = 98;
const WOMEN = 99;
