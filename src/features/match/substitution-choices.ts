import type { WorkerMatchView } from "@/game/live-match";
import type { Side } from "@/game/sim-contracts";
import type { Player } from "@/game/types";

/**
 * Who can leave and who can come on. The match refuses everyone else: a player who
 * was sent off cannot be replaced, and one who already played does not come back.
 */
export function substitutionChoices(
  { players, appeared }: Pick<WorkerMatchView, "players" | "appeared">,
  side: Side,
  bench: readonly (Player | undefined)[],
) {
  return {
    onPitch: players.filter((player) => player.side === side && !player.sentOff),
    benchAvailable: bench.filter(
      (player): player is Player =>
        player !== undefined &&
        !appeared.has(player.id) &&
        player.injuryWeeks === 0 &&
        !player.suspended,
    ),
  };
}
