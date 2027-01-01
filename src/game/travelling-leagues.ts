import { BUNDLED_LEAGUES, CLUBS, LEAGUES, LEGACY_LEAGUES } from "./data/leagues";
import { FORMER_CLUBS } from "./data/former-clubs";
import { MORE_LEAGUE_IDS } from "./data/more-leagues";
import type { CareerState, Club, League } from "./types";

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

let shipped: Set<string> | undefined;

/** The same for single clubs: a save made with a longer list can have some from the database. */
export function travellingClubs(career: CareerState): Club[] {
  const known = (shipped ??= new Set(
    [...BUNDLED_LEAGUES, ...LEGACY_LEAGUES]
      .flatMap((league) => league.clubs)
      .concat(FORMER_CLUBS)
      .map((club) => club.id),
  ));
  const ids = new Set([
    ...Object.values(career.leagueClubs ?? {}).flat(),
    ...career.fixtures.flatMap((fixture) => [fixture.home, fixture.away]),
  ]);
  return [...ids].flatMap((id) => {
    const club = known.has(id) ? undefined : CLUBS[id];
    return club && !MORE_LEAGUE_IDS.has(club.league) ? [club] : [];
  });
}

/**
 * Worker side. The ids come in a message: one that names something every object has, as
 * `__proto__`, is no club and is left out.
 */
export function installTravellingClubs(clubs: readonly Club[]): void {
  const arrived = clubs
    .filter((club) => !(club.id in Object.prototype))
    .map((club) => [club.id, { ...CLUBS[club.id], ...club }] as const);
  Object.assign(CLUBS, Object.fromEntries(arrived));
}

/** Worker side. The copy that travelled last wins: the player may have edited the league. */
export function installTravellingLeagues(leagues: readonly League[]): void {
  for (const league of leagues) {
    installTravellingClubs(league.clubs);
    const clubs = league.clubs.flatMap((club) =>
      Object.hasOwn(CLUBS, club.id) ? [CLUBS[club.id]!] : [],
    );
    const at = LEAGUES.findIndex((known) => known.id === league.id);
    if (at < 0) LEAGUES.push({ ...league, clubs });
    else LEAGUES[at] = { ...league, clubs };
  }
}
