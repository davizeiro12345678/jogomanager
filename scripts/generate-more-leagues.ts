/**
 * Writes the leagues that arrive after the first download from `more-leagues.json` (club lists
 * with their public source, read on 2026-12-31) and `more-league-names.mjs`.
 *
 *   npx tsx scripts/generate-more-leagues.ts
 *
 * A club the game already knows keeps its id, so careers, crests and edits stay with it. The
 * generation stops when a club has no name, plays in two leagues of one country, or when a league
 * would shrink: ids are part of the saves.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { format, resolveConfig } from "prettier";
import { BUNDLED_LEAGUES, CLUBS, LEAGUES, LEGACY_LEAGUES } from "../src/game/data/leagues";
import type { MoreLeague, MoreNamePool } from "../src/game/data/more-leagues-install";
import type { Club } from "../src/game/types";
import { COUNTRY_NAMES } from "./more-league-names.mjs";

type SourceClub = [name: string, sourceId?: string];
type SourceLeague = {
  id: string;
  name: string;
  country: string;
  /** 1 is the top division; "estadual" is a Brazilian state championship. */
  tier: number | "estadual";
  season: string;
  source: string;
  /** Leagues its champions move up to. */
  above: string[];
  clubs: SourceClub[];
};

const url = (path: string) => new URL(path, import.meta.url);
const source = JSON.parse(readFileSync(url("./more-leagues.json"), "utf8")) as SourceLeague[];

const FLAGS: Record<string, string> = {
  ...Object.fromEntries(BUNDLED_LEAGUES.map((league) => [league.country, league.flag])),
  "Irlanda do Norte": "🇬🇧",
  Kosovo: "🇽🇰",
  Moldávia: "🇲🇩",
  Luxemburgo: "🇱🇺",
  Gibraltar: "🇬🇮",
  Bahrein: "🇧🇭",
  "San Marino": "🇸🇲",
  Tanzânia: "🇹🇿",
  Quirguistão: "🇰🇬",
  Nicarágua: "🇳🇮",
  Botsuana: "🇧🇼",
};

/**
 * Strength is the game's own scale, not a published number. A new division takes the range the
 * game already gives to that level, moved down when the league above it is weak; a new country
 * takes the range of neighbours of a similar level.
 */
const LEVEL: Record<number, [number, number]> = {
  2: [54, 62],
  3: [52, 60],
  4: [50, 58],
  5: [48, 56],
};
const TOP: Record<string, [number, number]> = {
  "Irlanda do Norte": [55, 65],
  Kosovo: [57, 67],
  Moldávia: [57, 67],
  Luxemburgo: [54, 63],
  Gibraltar: [50, 58],
  Bahrein: [58, 67],
  "San Marino": [47, 55],
  Tanzânia: [57, 66],
  Quirguistão: [55, 64],
  Nicarágua: [55, 64],
  Botsuana: [54, 63],
};
const middle = ([min, max]: readonly [number, number]) => (min + max) / 2;
const average = (clubs: readonly Club[]) =>
  clubs.reduce((sum, club) => sum + club.strength, 0) / clubs.length;
const ranges = new Map<string, [number, number]>();
function strengthOf(league: SourceLeague): [number, number] {
  if (league.tier === "estadual") return [53, 61];
  if (league.tier === 1) {
    const top = TOP[league.country];
    if (!top) throw new Error(`Falta a faixa de força da 1ª divisão: ${league.country}`);
    return top;
  }
  const range = LEVEL[league.tier]!;
  const above = league.above.map((id) => {
    const known = ranges.get(id);
    if (known) return middle(known);
    const bundled = BUNDLED_LEAGUES.find((other) => other.id === id);
    if (!bundled) throw new Error(`${league.id}: liga acima desconhecida, ${id}`);
    return average(bundled.clubs);
  });
  const down = Math.max(0, Math.ceil(middle(range) + 2 - Math.min(...above)));
  return [Math.max(45, range[0] - down), range[1] - down];
}

/** Same club, whichever way the source writes it. */
const comparable = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\b(?:fc|cf|sc|ac|afc|fk|sk|nk)\b/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");
const slug = (name: string) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Clubs the game already has under a longer or older name than the source uses. */
const SAME_CLUB: Record<string, string> = {
  "w813:Tonnerre": "cmr_ton",
  "w813:Les Astres": "cmr_ast",
  "w319:Doxa": "cyp_dox",
  "w319:Enosis": "cyp_enp",
  "w319:Akritas": "cyp_akr",
  "w306:Al Mesaimeer": "qat_mes",
  "y4973:Kolkheti-1913 Poti": "geo_kol",
  "y5837:Tallinna Legion": "est_leg",
  "y5907:Makedonija Gjorche Petrov": "mkd_mak",
  "y5385:Jedinstvo": "mne_jed",
  "y5874:Santa Lucia FC": "mlt_slu",
};

const stateLeague = (id: string) => /^x5[67]\d\d$/.test(id);
/** National division first: that is the id the club's elite careers use. */
const bundledClubs = new Map<string, string>();
for (const league of [...BUNDLED_LEAGUES].sort(
  (a, b) => Number(stateLeague(a.id)) - Number(stateLeague(b.id)),
))
  for (const club of league.clubs)
    if (!bundledClubs.has(club.id)) bundledClubs.set(club.id, league.id);
const homes = new Map([...LEGACY_LEAGUES, ...LEAGUES].map((league) => [league.id, league.country]));
const countryOf = (club: Club) =>
  homes.get(bundledClubs.get(club.id) ?? club.league) ?? homes.get(club.league);
const byCountry = new Map<string, Club[]>();
for (const club of Object.values(CLUBS)) {
  const country = countryOf(club);
  if (!country) continue;
  const list = byCountry.get(country);
  if (list) list.push(club);
  else byCountry.set(country, [club]);
}
const sourceOf = (club: Club) => club.sourceTeamId ?? /_(\d{5,})$/.exec(club.id)?.[1];

const problems: string[] = [];
const claimed = new Map<string, string>();
const packs = source.map((league): MoreLeague => {
  const state = league.tier === "estadual";
  const flag = FLAGS[league.country];
  if (!flag) problems.push(`${league.id}: país sem bandeira, ${league.country}`);
  const range = strengthOf(league);
  ranges.set(league.id, range);
  const rows = league.clubs.map(([name, sourceId]) => {
    if (!name || /^clube$/i.test(name) || /[|;]/.test(name))
      problems.push(`${league.id}: nome inválido, "${name}"`);
    const same = SAME_CLUB[`${league.id}:${name}`];
    const known = (byCountry.get(league.country) ?? []).filter((club) => {
      if (same) return club.id === same;
      const theirs = sourceOf(club);
      // TheSportsDB numbers identify the club; the name decides only when one side has none.
      if (sourceId && !sourceId.startsWith("af") && theirs) return theirs === sourceId;
      return comparable(club.name) === comparable(name);
    });
    // A club of a league the game ships stays there: only state championships run in parallel.
    known.sort(
      (a, b) =>
        Number(bundledClubs.has(b.id)) - Number(bundledClubs.has(a.id)) ||
        Number(stateLeague(bundledClubs.get(a.id) ?? "")) -
          Number(stateLeague(bundledClubs.get(b.id) ?? "")),
    );
    const old = known[0];
    if (old && !state && bundledClubs.has(old.id)) {
      problems.push(`${league.id}: ${name} já joga em ${bundledClubs.get(old.id)} (${old.id})`);
    }
    const id = old?.id ?? `${league.id}_${sourceId ?? slug(name)}`;
    const other = claimed.get(id);
    if (other) problems.push(`${league.id}: ${name} repetido, ${id} em ${other}`);
    claimed.set(id, league.id);
    if (old) return comparable(old.name) === comparable(name) ? id : `${id}|${name}`;
    return [id, name, ...(sourceId ? [sourceId] : [])].join("|");
  });
  return [
    league.id,
    league.name,
    league.country,
    flag ?? "",
    league.season,
    league.source,
    range,
    rows.join(";"),
  ];
});
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}

const leaguesByNames = new Map<string, string[]>();
for (const { id, country } of source) {
  const names = COUNTRY_NAMES[country];
  if (!names) throw new Error(`Faltam nomes de atletas: ${country}`);
  // A country whose names were written here for another one.
  const key = typeof names === "string" && names in COUNTRY_NAMES ? names : country;
  const list = leaguesByNames.get(key);
  if (list) list.push(id);
  else leaguesByNames.set(key, [id]);
}
const pools = [...leaguesByNames].map(([country, ids]): MoreNamePool => [
  ids.join(" "),
  COUNTRY_NAMES[country]!,
]);

/** The same layout as the rest of the code, so the linter has nothing to say about it. */
async function write(file: URL | string, text: string) {
  const options = await resolveConfig(new URL("../package.json", import.meta.url));
  writeFileSync(file, await format(text, { ...options, parser: "typescript" }));
}

const header = "// Generated by scripts/generate-more-leagues.ts.";
await write(
  url("../src/game/data/more-league-ids.generated.ts"),
  `${header}\nexport const MORE_LEAGUE_ID_LIST: string =\n  ${JSON.stringify(source.map(({ id }) => id).join(" "))};\n`,
);
await write(
  url("../src/game/data/more-leagues.generated.ts"),
  `${header} Reached only through import().\n` +
    `import type { MoreLeague, MoreNamePool } from "./more-leagues-install";\n` +
    `export const MORE_LEAGUES: readonly MoreLeague[] = [\n${packs.map((pack) => `${JSON.stringify(pack)},\n`).join("")}];\n` +
    `export const MORE_NAME_POOLS: readonly MoreNamePool[] = [\n${pools.map((pool) => `${JSON.stringify(pool)},\n`).join("")}];\n`,
);
const slots = source.reduce((sum, league) => sum + league.clubs.length, 0);
console.log(`${source.length} ligas, ${slots} vagas, ${pools.length} conjuntos de nomes`);
