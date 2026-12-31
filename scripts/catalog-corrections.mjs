/**
 * What the source collection leaves out or gets wrong, written once. Both ways of producing
 * `src/game/data/league-memberships.generated.ts` read this file: the full generation
 * (`catalog-source-generate.mjs`) and the offline pass (`catalog-apply-corrections.mjs`),
 * which needs no collected source and leaves every other row as it is.
 */
import { FRENCH_N2_GROUPS } from "./catalog-official-overrides.mjs";

/**
 * Clubs born in the generated file: no older list holds their name. The groups are the CBF's
 * (`src/game/data/serie-d.ts`); the number is the club's id on TheSportsDB, where it is known.
 */
const SERIE_D_NAMES = {
  y5079d_capitaldf: ["Capital-DF", "150114"],
  y5079d_operariomt: ["Operário-MT", "144964"],
  y5079d_uniaomt: ["União-MT", "142267"],
  y5079f_sampaiocorreama: ["Sampaio Corrêa-MA"],
  y5079g_atleticoce: ["Atlético-CE", "142262"],
  y5079h_centralpe: ["Central-PE", "142914"],
  y5079i_decisaope: ["Decisão-PE", "152657"],
  y5079j_atleticoba: ["Atlético-BA", "142278"],
  y5079k_abecatgo: ["ABECAT-GO", "152629"],
  y5079k_operarioms: ["Operário-MS", "147149"],
  y5079l_portoba: ["Porto-BA", "152607"],
  y5079m_portuguesasp: ["Portuguesa-SP"],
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

/** `id|name|source` rows, as the generated file keeps them. */
export const parseClubs = (text) => text.split(";").map((row) => row.split("|"));
export const writeClubs = (rows) =>
  rows
    .map((row) => {
      const cells = row.map((cell) => cell ?? "");
      while (cells.length > 1 && !cells.at(-1)) cells.pop();
      return cells.join("|");
    })
    .join(";");

/**
 * Completes one league's rows. `isNamed(id)` says whether an older list already names a club;
 * a row that ends without any name stops the generation, because the game would print "Clube"
 * and take every such club for the same one.
 */
export function correctClubs(leagueId, rows, isNamed) {
  return rows.map(([id, name, source]) => {
    if (!name && !isNamed(id)) [name, source = source] = CLUB_NAMES[id] ?? [];
    if (!name && !isNamed(id)) throw new Error(`Clube sem nome em ${leagueId}: ${id}`);
    if (name && /^clube$/i.test(name.trim()))
      throw new Error(`Nome genérico em ${leagueId}: ${id}`);
    return [id, name, source];
  });
}
