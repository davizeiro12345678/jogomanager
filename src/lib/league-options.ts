/**
 * Leagues as people pick them from a list: the country beside every name, men's
 * and women's competitions apart, and one language at a time. Nine league names
 * repeat across countries ("Premier League" alone is used by four).
 */
import type { League } from "@/game/types";
import { isRetiredLeague } from "@/game/data/retired-leagues";
import { countrySearchKey } from "@/game/career-countries";
import { featureMessageLanguage, featureMessages } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-identifiers";

type ListedLeague = Pick<League, "id" | "name" | "country">;
export type LeagueOptionGroup = { label: string; leagues: { id: string; label: string }[] };

const MESSAGES = {
  pt: { men: "Ligas masculinas", women: "Ligas femininas", group: "Grupo", world: "Internacional" },
  en: { men: "Men's leagues", women: "Women's leagues", group: "Group", world: "International" },
  es: { men: "Ligas masculinas", women: "Ligas femeninas", group: "Grupo", world: "Internacional" },
};

// Two of the bundled women's leagues do not say so in their names.
const WOMENS_IDS = new Set(["x5202", "x5203", "x5206", "x5208", "x5209"]);
const WOMENS_NAME = /\b(?:wom[ae]n|femen|f[eé]min|frauen|damall|kvinne|ladies|n?wsl)/i;

export function isWomensLeague({ id, name }: Pick<League, "id" | "name">): boolean {
  return WOMENS_IDS.has(id) || WOMENS_NAME.test(name);
}

// The four home nations have no region code of their own, and the browser calls
// Hong Kong "Hong Kong SAR China".
const OWN_NAMES: Record<string, { pt: string; en: string; es: string }> = {
  eng: { pt: "Inglaterra", en: "England", es: "Inglaterra" },
  sct: { pt: "Escócia", en: "Scotland", es: "Escocia" },
  wls: { pt: "País de Gales", en: "Wales", es: "Gales" },
  nir: { pt: "Irlanda do Norte", en: "Northern Ireland", es: "Irlanda del Norte" },
  hkg: { pt: "Hong Kong", en: "Hong Kong", es: "Hong Kong" },
};
// Short names the game uses, which the browser spells differently.
const GAME_NAMES: Record<string, string> = {
  NL: "Holanda",
  BY: "Belarus",
  AE: "Emirados Árabes",
  FO: "Ilhas Faroé",
  CD: "RD Congo",
  BH: "Bahrein",
  MD: "Moldávia",
};
const IMPORTED_NAMES: Record<string, string> = {
  "congo dr": "CD",
  usa: "US",
  "ivory coast": "CI",
  "czech republic": "CZ",
  bosnia: "BA",
  macedonia: "MK",
  turkey: "TR",
  world: "world",
};

const regionNames = (locale: string) =>
  new Intl.DisplayNames(locale, { type: "region", fallback: "none" });

/** Country name → region code, for one language. */
function regionsIn(locale: "pt-BR" | "en", extra: Record<string, string>): Map<string, string> {
  const names = regionNames(locale);
  const regions = new Map<string, string>();
  for (let a = 65; a <= 90; a++)
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b);
      const name = names.of(code);
      if (name && !regions.has(countrySearchKey(name))) regions.set(countrySearchKey(name), code);
    }
  for (const [code, nation] of Object.entries(OWN_NAMES))
    regions.set(countrySearchKey(nation[locale === "en" ? "en" : "pt"]), code);
  for (const [name, code] of Object.entries(extra)) regions.set(name, code);
  return regions;
}

let bundled: Map<string, string> | undefined;
let imported: Map<string, string> | undefined;
const readers: Partial<Record<"pt" | "en" | "es", Intl.DisplayNames>> = {};

/**
 * The league's country in the reader's language, with one name for each country:
 * the bundled leagues call it "México" and the imported ones "Mexico".
 */
export function leagueCountry({ country }: Pick<League, "country">, lang: Lang): string {
  const language = featureMessageLanguage(lang);
  const key = countrySearchKey(country);
  bundled ??= regionsIn(
    "pt-BR",
    Object.fromEntries(
      Object.entries(GAME_NAMES).map(([code, name]) => [countrySearchKey(name), code]),
    ),
  );
  const code = bundled.get(key) ?? (imported ??= regionsIn("en", IMPORTED_NAMES)).get(key);
  if (!code) return country;
  if (code === "world") return MESSAGES[language].world;
  const nation = OWN_NAMES[code];
  if (nation) return nation[language];
  if (language === "pt" && GAME_NAMES[code]) return GAME_NAMES[code];
  readers[language] ??= regionNames(language === "pt" ? "pt-BR" : language);
  return readers[language].of(code) ?? country;
}

const NATION_BEFORE =
  /^(?:Andorran|Argentina|Australia|Austrian|Belgian|Bulgarian|Chile|China|Chinese|Croatian|Czech|Danish|Denmark|Ecuadorian|English|Estonian|Faroe Islands|Finnish|French|Germany?|Greek|Hong Kong|Hungarian|Icelandic|Indian|Iranian|Irish|Israeli|Italian|Italy|Jamaica|Japanese|Malaysian|Mexican|Moroccan|New Zealand|Norway|Norwegian|Peruvian|Philippines|Polish|Portugal|Romanian|Russian?|Scottish|Serbian|Singapore|Slovakian|Slovenian|Spanish|Sweden|Swedish|Swiss|Turkish|Ukrainian|Venezuelan|Vietnam)\s+/;
const NATION_AFTER =
  /\s+(?:de (?:Botsuana|Hong Kong|Luxemburgo|Singapura)|do (?:Azerbaijão|Bahrein|Kosovo)|dos Emirados|andorrana|Armênia|austríaca|bielorrussa|búlgara|catariana|cazaque|chilena|chinesa|cipriota|croata|dinamarquesa|egípcia|equatoriana|escoc[eê]sa?|eslovaca|faroesa|georgiana|indiana|inglesa|iraquiana|irlandesa|islandesa|jamaicana|jordaniana|kuwaitiana|letã|macedônia|malaia|maltesa|marfinense|moldava|montenegrina|neozelandesa|nicaraguense|norte-irland[eê]sa?|norueguesa|panameña|peruana|polonesa|portuguesa|quirguiz|romena|russa|saudita|senegalesa|sérvia|sul-africana|suíça|tcheca|turca|ucraniana|uzbeque|venezuelana|zambiana)(?=$| ·| B ·| Classic| feminina| \()/i;

// The catalogue describes divisions in Portuguese; proper names stay as they are at home.
const DIVISION_WORDS: Record<"en" | "es", Record<string, string>> = {
  en: {
    "1ª Divisão": "1st Division",
    "2ª Divisão": "2nd Division",
    "3ª Divisão": "3rd Division",
    "1ª Liga": "1st League",
    "2ª Liga": "2nd League",
    "3ª Liga": "3rd League",
    "Divisão Um": "Division One",
    "Divisão Nacional": "National Division",
    Divisão: "Division",
    feminina: "Women",
    Norte: "North",
    Sul: "South",
    Leste: "East",
    Oeste: "West",
    Centro: "Central",
    Nordeste: "Northeast",
    Noroeste: "Northwest",
    Sudeste: "Southeast",
    Sudoeste: "Southwest",
  },
  es: {
    "1ª Divisão": "1ª División",
    "2ª Divisão": "2ª División",
    "3ª Divisão": "3ª División",
    "Divisão Um": "División Uno",
    Divisão: "División",
    feminina: "femenina",
    Sul: "Sur",
    Leste: "Este",
    Nordeste: "Noreste",
    Sudeste: "Sureste",
    Sudoeste: "Suroeste",
  },
};
const DIVISION =
  /[123]ª (?:Divisão|Liga)|Divisão (?:Um|Nacional)|Divisão|feminina|Nordeste|Noroeste|Norte|Sudeste|Sudoeste|Sul|Leste|Oeste|Centro/g;
const REGION = /^(?:Nor|Su|Les|Oes|Cen)/;

/** The competition's own name, without the country that already stands beside it. */
export function leagueName(name: string, lang: Lang): string {
  const own = name
    .replace(NATION_BEFORE, "")
    .replace(NATION_AFTER, "")
    .replace(/(?: ·)? (?:Group|Grupo) /, ` ${featureMessages(lang, MESSAGES).group} `);
  const language = featureMessageLanguage(lang);
  if (language === "pt") return own;
  // "Oberliga Baviera Norte" is a name; "Southern League · Sul" says which group it is.
  return own.replace(DIVISION, (word, at: number) =>
    REGION.test(word) && !own.slice(0, at).includes(" · ")
      ? word
      : (DIVISION_WORDS[language][word] ?? word),
  );
}

/** One line for a league outside a list: "Inglaterra · Premier League". */
export function leagueLabel(league: Pick<League, "name" | "country">, lang: Lang): string {
  return `${leagueCountry(league, lang)} · ${leagueName(league.name, lang)}`;
}

/** Brazil first, then the other countries in alphabetical order; divisions keep theirs. */
export function leagueOptionGroups(
  leagues: readonly ListedLeague[],
  lang: Lang,
): LeagueOptionGroup[] {
  const text = featureMessages(lang, MESSAGES);
  const rows = leagues
    .filter((league) => !isRetiredLeague(league.id))
    .map((league) => ({
      id: league.id,
      label: leagueLabel(league, lang),
      women: isWomensLeague(league),
      // Compared as plain text: the server and the browser must agree on the order.
      order: league.country === "Brasil" ? "" : countrySearchKey(leagueCountry(league, lang)),
    }))
    .sort((a, b) => (a.order < b.order ? -1 : a.order > b.order ? 1 : 0));
  return [
    { label: text.men, leagues: rows.filter((row) => !row.women) },
    { label: text.women, leagues: rows.filter((row) => row.women) },
  ].filter((group) => group.leagues.length > 0);
}
