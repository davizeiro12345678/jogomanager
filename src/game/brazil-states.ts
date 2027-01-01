/** The state of each club and what follows from it: the groups of Série C. */
import { FEDERATIONS } from "./data/federations";
import { LEAGUES } from "./data/leagues";
import { SERIE_D_GROUPS, SERIE_D_IDS } from "./data/serie-d";

let states: { size: number; last: unknown; of: Map<string, string> } | undefined;
/** The state of a Brazilian club. State championships can arrive after the first question. */
export function stateOf(clubId: string): string | undefined {
  const last = LEAGUES[LEAGUES.length - 1];
  if (!states || states.size !== LEAGUES.length || states.last !== last) {
    const of = new Map<string, string>();
    const league = new Map(LEAGUES.map((l) => [l.id, l]));
    for (const { uf, leagueId, clubs } of FEDERATIONS) {
      for (const id of clubs) of.set(id, uf);
      for (const club of league.get(leagueId)?.clubs ?? []) of.set(club.id, uf);
    }
    SERIE_D_IDS.forEach((id, g) =>
      league.get(id)?.clubs.forEach((club, i) => {
        const uf = SERIE_D_GROUPS[g]?.[i]?.slice(-2);
        if (uf && !of.has(club.id)) of.set(club.id, uf);
      }),
    );
    states = { size: LEAGUES.length, last, of };
  }
  return states.of.get(clubId);
}

const order = new Map(FEDERATIONS.map((f, i) => [f.uf, i]));
const place = (id: string) => order.get(stateOf(id) ?? "") ?? FEDERATIONS.length;
/** From north to south, then by id: the same order everywhere. */
export const byRegion = (clubs: readonly string[]) =>
  [...clubs].sort((a, b) => place(a) - place(b) || a.localeCompare(b));

/** Série C from 2028 on: 28 clubs in two groups of 14, north and south, inside the same league. */
export function serieCGroups(leagueId: string, clubs: readonly string[]): string[][] | null {
  if (leagueId !== "bra3" || clubs.length < 28) return null;
  const sorted = byRegion(clubs);
  return [sorted.slice(0, sorted.length / 2), sorted.slice(sorted.length / 2)];
}

/** Each club meets the others once: Série C with 20 or 24 clubs (CBF) and the Capixaba. */
export const singleRound = (leagueId: string, clubs: number) =>
  leagueId === "x5686" || (leagueId === "bra3" && clubs < 28);
