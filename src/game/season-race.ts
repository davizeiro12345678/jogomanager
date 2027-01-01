import { leagueClubIds } from "./league-clubs";
import { leagueTable } from "./standings";
import type { CareerState } from "./types";

export interface RaceClub {
  clubId: string;
  /** Table position after each played round, 1 first; index 0 is round one. */
  positions: number[];
  points: number[];
}

export interface SeasonRace {
  rounds: number;
  clubs: RaceClub[];
}

/** The table after every played round, from the same standings the league page shows. */
export function seasonRace(
  career: Pick<CareerState, "leagueId" | "leagueClubs" | "fixtures" | "clubId">,
): SeasonRace {
  const ids = leagueClubIds(career as CareerState);
  const played = career.fixtures.filter(
    (f) => !f.stage && f.homeGoals !== null && f.awayGoals !== null,
  );
  const rounds = played.reduce((last, f) => Math.max(last, f.round), 0);
  const clubs = new Map(
    ids.map((clubId): [string, RaceClub] => [clubId, { clubId, positions: [], points: [] }]),
  );
  for (let round = 1; round <= rounds; round++) {
    const table = leagueTable(
      career.leagueId,
      ids,
      played.filter((f) => f.round <= round),
    );
    table.forEach((row, index) => {
      const club = clubs.get(row.clubId);
      club?.positions.push(index + 1);
      club?.points.push(row.pts);
    });
  }
  return { rounds, clubs: [...clubs.values()] };
}
