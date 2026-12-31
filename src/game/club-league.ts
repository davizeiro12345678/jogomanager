import { CLUBS } from "./data/leagues";
import { leagueClubIds } from "./league-clubs";
import type { CareerState, NewsItem } from "./types";

/**
 * The league a club plays in during this career. The catalog still names the league it
 * started in, before any promotion or relegation.
 */
export function leagueOfClub(
  state: Pick<CareerState, "leagueClubs">,
  clubId: string,
): string | undefined {
  const club = CLUBS[clubId];
  if (!club) return undefined;
  return (
    Object.entries(state.leagueClubs ?? {}).find(
      ([, ids]) => Array.isArray(ids) && ids.includes(clubId),
    )?.[0] ?? club.league
  );
}

/**
 * Whether a club is in a league this season. Série D changes its clubs every year, so one that
 * lost its place keeps a name and no matches: whoever took it over could not finish the season.
 */
export function playsThisSeason(state: CareerState, clubId: string): boolean {
  const leagueId = leagueOfClub(state, clubId);
  return !!leagueId && leagueClubIds(state, leagueId).includes(clubId);
}

/**
 * The round starts over when the manager changes club, so the news of one week can
 * repeat an id already in the list. Only those gain a suffix; the others stay as saved.
 */
export function freshNews(
  state: Pick<CareerState, "news" | "clubId" | "season">,
  items: NewsItem[],
): NewsItem[] {
  const taken = new Set(state.news.map((item) => item.id));
  return items.map((item) => {
    let id = item.id;
    for (let n = 1; taken.has(id); n++) id = `${item.id}-${state.clubId}-s${state.season}-${n}`;
    taken.add(id);
    return id === item.id ? item : { ...item, id };
  });
}
