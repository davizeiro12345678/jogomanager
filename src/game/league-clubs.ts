/** The clubs of a league in this career. Small on purpose: every screen needs it. */
import { getLeague } from "./data/leagues";
import type { CareerState } from "./types";

export function leagueClubIds(state: CareerState, leagueId?: string): string[] {
  const id = leagueId ?? state.leagueId;
  const saved = state.leagueClubs?.[id];
  return saved?.length ? [...saved] : getLeague(id).clubs.map((c) => c.id);
}

/** How many clubs a league has in a year. The CBF grows Série C to 24 in 2027 and 28 in 2028. */
export function leagueCapacity(leagueId: string, year: number): number {
  const size = getLeague(leagueId).clubs.length;
  return leagueId === "bra3" ? size + 4 * Math.max(0, Math.min(2028, year) - 2026) : size;
}
