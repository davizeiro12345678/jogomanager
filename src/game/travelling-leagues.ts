import { BUNDLED_LEAGUES, CLUBS, LEAGUES } from "./data/leagues";
import { MORE_LEAGUE_IDS } from "./data/more-leagues";
import type { CareerState, League } from "./types";

/**
 * The simulation worker only knows the leagues the game ships. One that came from the
 * database or was created by the player goes along with the career, or the round would be
 * computed as if the club played in the Brasileirão.
 */
export function travellingLeagues(career: CareerState): League[] {
  const league = LEAGUES.find((candidate) => candidate.id === career.leagueId);
  if (!league || MORE_LEAGUE_IDS.has(league.id)) return [];
  return BUNDLED_LEAGUES.some((bundled) => bundled.id === league.id) ? [] : [league];
}

/** Worker side. The copy that travelled last wins: the player may have edited the league. */
export function installTravellingLeagues(leagues: readonly League[]): void {
  for (const league of leagues) {
    const clubs = league.clubs.map((club) => (CLUBS[club.id] = { ...CLUBS[club.id], ...club }));
    const at = LEAGUES.findIndex((known) => known.id === league.id);
    if (at < 0) LEAGUES.push({ ...league, clubs });
    else LEAGUES[at] = { ...league, clubs };
  }
}
