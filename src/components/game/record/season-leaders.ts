/** Who is deciding the season: at most four names, each with a figure that means something. */
import { formOf } from "@/game/events";
import type { MatchLogEntry, Player } from "@/game/types";

export type LeaderKind = "goals" | "assists" | "rating" | "form";

export interface Leader {
  kind: LeaderKind;
  player: Player;
  value: number;
  /** The next one on the list, or nothing when nobody else has a figure. */
  next: { player: Player; value: number } | null;
}

/** One good night is not an average. */
const MIN_RATED = 3;

export interface Rating {
  /** With one decimal, as it is shown: a lead that cannot be seen is a tie. */
  average: number;
  games: number;
}

export function averageRatings(matches: readonly MatchLogEntry[]): Map<string, Rating> {
  const sums = new Map<string, { total: number; games: number }>();
  for (const match of matches)
    for (const { pid, minutes, rating } of match.players ?? []) {
      if (!(minutes > 0) || !Number.isFinite(rating)) continue;
      const sum = sums.get(pid) ?? { total: 0, games: 0 };
      sums.set(pid, { total: sum.total + rating, games: sum.games + 1 });
    }
  return new Map(
    [...sums].map(([pid, { total, games }]) => [
      pid,
      { average: Math.round((total / games) * 10) / 10, games },
    ]),
  );
}

export function seasonLeaders(
  players: readonly Player[],
  ratings: ReadonlyMap<string, Rating>,
): Leader[] {
  const read: Record<LeaderKind, (player: Player) => number | null> = {
    goals: (p) => p.goals,
    assists: (p) => p.assists,
    rating: (p) => {
      const rating = ratings.get(p.id);
      return rating && rating.games >= MIN_RATED ? rating.average : null;
    },
    // Form without a match only says who trained well.
    form: (p) => (p.apps > 0 ? formOf(p) : null),
  };
  return (Object.keys(read) as LeaderKind[]).flatMap((kind) => {
    const rows = players
      .flatMap((player) => {
        const value = read[kind](player);
        return value === null ? [] : [{ player, value }];
      })
      .sort((a, b) => b.value - a.value || b.player.ovr - a.player.ovr);
    const [first, second] = rows;
    // Zero for everybody, or the same figure for everybody, names nobody.
    if (!first || first.value <= 0) return [];
    if (rows.length > 1 && rows.at(-1)!.value === first.value) return [];
    return [{ kind, ...first, next: second && second.value > 0 ? second : null }];
  });
}
