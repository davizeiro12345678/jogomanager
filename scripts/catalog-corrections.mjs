/**
 * What the source collection leaves out or gets wrong, written once. Both ways of producing
 * `src/game/data/league-memberships.generated.ts` read this file: the full generation
 * (`catalog-source-generate.mjs`) and the offline pass (`catalog-apply-corrections.mjs`),
 * which needs no collected source and leaves every other row as it is.
 */
import { LEAGUE_NAMES } from "./catalog-league-names.mjs";
import { MEMBERSHIP_CORRECTIONS } from "./catalog-membership-corrections.mjs";
import { FRENCH_N2_GROUPS } from "./catalog-official-overrides.mjs";

/**
 * Clubs born in the generated file: no older list holds their name. The groups are the CBF's
 * (`src/game/data/serie-d.ts`); the number is the club's id on TheSportsDB, where it is known.
 */
const SERIE_D_NAMES = {
  y5079d_capitaldf: ["Capital-DF", "150114"],
  y5079d_operariomt: ["Operário-MT", "144964"],
  y5079d_uniaomt: ["União-MT", "142267"],
  y5079f_sampaiocorreama: ["Sampaio Corrêa-MA", "134745"],
  y5079g_atleticoce: ["Atlético-CE", "142262"],
  y5079h_centralpe: ["Central-PE", "142914"],
  y5079i_decisaope: ["Decisão-PE", "152657"],
  y5079j_atleticoba: ["Atlético-BA", "142278"],
  y5079k_abecatgo: ["ABECAT-GO", "152629"],
  y5079k_operarioms: ["Operário-MS", "147149"],
  y5079l_portoba: ["Porto-BA", "152607"],
  y5079m_portuguesasp: ["Portuguesa-SP", "134283"],
  y5079n_sampaiocorrearj: ["Sampaio Corrêa-RJ", "152621"],
};

const normalize = (name) =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const FRENCH_NAMES = Object.fromEntries(
  FRENCH_N2_GROUPS.flatMap((group, i) =>
    group.map((name) => [`y${5777 + i}_${normalize(name)}`, [name]]),
  ),
);

const CLUB_NAMES = {
  ...FRENCH_NAMES,
  ...SERIE_D_NAMES,
  arg2_midland: ["Ferrocarril Midland"],
};

/**
 * `id|name|source` rows, as the generated file keeps them. The file is part of the first download:
 * an id made of the league and a number, as most are, keeps only the number.
 */
export const parseClubs = (text, leagueId) =>
  text
    ? text.split(";").map((row) => {
        const [id, ...rest] = row.split("|");
        return [/^\d/.test(id) ? `${leagueId}_${id}` : id, ...rest];
      })
    : [];
export const writeClubs = (rows, leagueId) =>
  rows
    .map((row) => {
      const cells = row.map((cell) => cell ?? "");
      const own = cells[0].startsWith(`${leagueId}_`) ? cells[0].slice(leagueId.length + 1) : "";
      if (/^\d+$/.test(own)) cells[0] = own;
      while (cells.length > 1 && !cells.at(-1)) cells.pop();
      return cells.join("|");
    })
    .join(";");

/** The league's name in Portuguese, or the one the record already has. */
export const correctName = (leagueId, name) => LEAGUE_NAMES[leagueId] ?? name;

/** Leagues that need a record even when the source has none. */
export const CORRECTED_LEAGUES = Object.keys(MEMBERSHIP_CORRECTIONS);
/** Where the list and its season come from, when that is not the record's own source. */
export const correctOrigin = (leagueId, { source, season }) => ({
  source: MEMBERSHIP_CORRECTIONS[leagueId]?.source ?? source,
  season: MEMBERSHIP_CORRECTIONS[leagueId]?.season ?? season,
});

function correctMembers(leagueId, rows) {
  const correction = MEMBERSHIP_CORRECTIONS[leagueId];
  if (!correction) return rows;
  const { size, remove = [], add = [] } = correction;
  const kept = rows.filter(([id]) => !remove.includes(id));
  const present = new Set(kept.map(([id]) => id));
  const members = [...kept, ...add.filter(([id]) => !present.has(id))];
  if (members.length !== size)
    throw new Error(`${leagueId} ficou com ${members.length} clubes, e a fonte diz ${size}`);
  return members;
}

/**
 * Completes one league's rows. `isNamed(id)` says whether an older list already names a club;
 * a row that ends without any name stops the generation, because the game would print "Clube"
 * and take every such club for the same one.
 */
export function correctClubs(leagueId, rows, isNamed) {
  return correctMembers(leagueId, rows).map(([id, name, source]) => {
    const [ownName, ownSource] = CLUB_NAMES[id] ?? [];
    if (!name && !isNamed(id)) name = ownName;
    source ||= ownSource;
    if (!name && !isNamed(id)) throw new Error(`Clube sem nome em ${leagueId}: ${id}`);
    if (name && /^clube$/i.test(name.trim()))
      throw new Error(`Nome genérico em ${leagueId}: ${id}`);
    return [id, name, source];
  });
}
