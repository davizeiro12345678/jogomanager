import type { Club, League } from "../types";
import { BUNDLED_LEAGUES, CLUBS, LEAGUES } from "./leagues";
import { MORE_LEAGUES, MORE_NAME_POOLS } from "./more-leagues.generated";
import { registerNamePool } from "./names";

/**
 * `clubs` holds `id|name|source id` rows separated by semicolons; a row with only the id is a
 * club the game already has. `strength` is the range of the level the league plays at.
 */
export type MoreLeague = [
  id: string,
  name: string,
  country: string,
  flag: string,
  season: string,
  source: string,
  strength: [min: number, max: number],
  clubs: string,
];
/** Names for the athletes of some leagues, or the id of the league whose names they share. */
export type MoreNamePool = [leagues: string, names: string | [first: string, last: string]];

/** Same recipe as the leagues imported before: fixed by the id, never by the order. */
function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i++)
    value = Math.imul(value ^ text.charCodeAt(i), 16777619) >>> 0;
  value = Math.imul(value ^ (value >>> 15), 2246822519) >>> 0;
  return (value ^ (value >>> 13)) >>> 0;
}

function clubFrom(id: string, name: string, league: MoreLeague): Club {
  const [min, max] = league[6];
  const seed = hash(id);
  return {
    id,
    name,
    short: name
      .replace(/[^\p{L}\p{N}]/gu, "")
      .slice(0, 3)
      .toUpperCase(),
    league: league[0],
    primary: `#${(hash(`${id}:cor`) & 0xffffff).toString(16).padStart(6, "0")}`,
    secondary: "#ffffff",
    strength: min + (seed % (max - min + 1)),
  };
}

/**
 * Puts the leagues right after the bundled ones, wherever the imported and the user's own
 * leagues already are, so the order never depends on the network. Answers whether it changed
 * anything.
 */
export function installMoreLeagues(packs: readonly MoreLeague[] = MORE_LEAGUES): boolean {
  const present = new Set(LEAGUES.map((league) => league.id));
  const inUse = new Set(BUNDLED_LEAGUES.flatMap((league) => league.clubs.map((club) => club.id)));
  const added = packs
    .filter(([id]) => !present.has(id))
    .map((pack): League => {
      const [id, name, country, flag, season, source, , rows] = pack;
      return {
        id,
        name,
        country,
        flag,
        membershipSeason: season,
        membershipSource: source,
        catalogStatus: "sourced",
        clubs: rows.split(";").map((row) => {
          const [clubId = "", clubName = "", sourceTeamId] = row.split("|");
          let club = CLUBS[clubId];
          if (!club) {
            club = clubFrom(clubId, clubName, pack);
            CLUBS[clubId] = club;
          } else if (!inUse.has(clubId)) {
            // Known from older snapshots only: this is the league it plays in now.
            club.league = id;
          }
          if (sourceTeamId) club.sourceTeamId ??= sourceTeamId;
          return club;
        }),
      };
    });
  LEAGUES.splice(BUNDLED_LEAGUES.length, 0, ...added);
  for (const [leagues, names] of MORE_NAME_POOLS) registerNamePool(leagues.split(" "), names);
  return added.length > 0;
}
