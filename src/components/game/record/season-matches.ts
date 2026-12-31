/** The matches of the current club, read from the save for the results page. */
import type { CareerState, MatchLogEntry } from "@/game/types";

/**
 * Newest first: the rule of `coachResults`, without its limit of twenty. A save
 * from before the match log still knows its scores, so those are listed too,
 * without the players.
 */
export function clubMatches(
  career: Pick<CareerState, "clubId" | "season" | "matchLog" | "results">,
): MatchLogEntry[] {
  const { clubId, season } = career;
  const log = (career.matchLog ?? []).filter((m) => !m.clubId || m.clubId === clubId);
  const known = new Set(log.filter((m) => m.season === season).map((m) => m.round));
  const scores = career.results.flatMap((r): MatchLogEntry[] => {
    const home = r.home === clubId;
    if (known.has(r.round) || (!home && r.away !== clubId)) return [];
    return [
      {
        season,
        round: r.round,
        comp: "Liga",
        opponentId: home ? r.away : r.home,
        home,
        gf: home ? r.hg : r.ag,
        ga: home ? r.ag : r.hg,
        players: [],
      },
    ];
  });
  if (!scores.length) return log;
  return [...log, ...scores].sort((a, b) => b.season - a.season || b.round - a.round);
}

export interface Tally {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  scored: number;
  conceded: number;
  /** Share of the points in dispute, from 0 to 100. */
  rate: number;
}

export function tallyOf(matches: readonly Pick<MatchLogEntry, "gf" | "ga">[]): Tally {
  const played = matches.length;
  const won = matches.filter((m) => m.gf > m.ga).length;
  const drawn = matches.filter((m) => m.gf === m.ga).length;
  return {
    played,
    won,
    drawn,
    lost: played - won - drawn,
    scored: matches.reduce((sum, m) => sum + m.gf, 0),
    conceded: matches.reduce((sum, m) => sum + m.ga, 0),
    rate: played ? Math.round(((won * 3 + drawn) / (played * 3)) * 100) : 0,
  };
}
