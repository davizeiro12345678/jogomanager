import { replacementsFor, TIRED_BELOW } from "@/game/career-desk";
import { FORMATIONS } from "@/game/formations";
import type { CareerState, Player } from "@/game/types";

/** Phones have room for this many without pushing the dressing room away. */
const SHOWN = 5;

export interface BenchRow {
  player: Player;
  /** The starter of his position who would leave. */
  starter: Player;
  /** Levels gained (or lost, negative) with the change. */
  gain: number;
  /** The starter may not last the match. */
  fresher: boolean;
  /** He is a goalkeeper, and an outfield player stands in the goal. */
  keeper: boolean;
}

/** The reserves who can play now, the ones who would improve the eleven first. */
export function benchView(career: CareerState): BenchRow[] {
  const starters = career.lineup.flatMap((id) => career.players[id] ?? []);
  const goal = FORMATIONS[career.tactics.formation].findIndex(({ pos }) => pos === "GK");
  const inGoal = [career.players[career.lineup[goal] ?? ""] ?? []].flat();
  const rows = replacementsFor(career, 0).flatMap((player): BenchRow[] => {
    const same = starters.filter((starter) => starter.pos === player.pos);
    const keeper = player.pos === "GK" && !same.length;
    const rivals = keeper ? inGoal : same;
    if (!rivals.length) return [];
    const starter = rivals.reduce((a, b) => (b.ovr < a.ovr ? b : a));
    return [
      {
        player,
        starter,
        gain: Math.round(player.ovr) - Math.round(starter.ovr),
        fresher: starter.condition < TIRED_BELOW && player.condition >= TIRED_BELOW,
        keeper,
      },
    ];
  });
  return rows
    .sort(
      (a, b) =>
        Number(b.keeper) - Number(a.keeper) ||
        Number(b.fresher) - Number(a.fresher) ||
        b.gain - a.gain,
    )
    .slice(0, SHOWN);
}
