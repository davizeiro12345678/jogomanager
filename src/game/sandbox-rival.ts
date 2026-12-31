import { CLUBS } from "./data/leagues";
import type { TeamSetup } from "./sim";
import type { CareerState, Player } from "./types";

type FreePlay = Pick<CareerState, "sandbox">;

/** What the person chose for this club in free play, over the strength of the catalogue. */
export function sandboxStrength(state: FreePlay, clubId: string, rival: boolean) {
  const chosen = state.sandbox?.strength?.[clubId];
  const extra = rival ? (state.sandbox?.rival ?? 0) : 0;
  if (chosen === undefined && !extra) return undefined;
  return (chosen ?? CLUBS[clubId]?.strength ?? 70) + extra;
}

const RATINGS = ["ovr", "pace", "shooting", "passing", "defending", "physical"] as const;

/**
 * The opponent of a live match with the difficulty chosen in free play. Two points
 * for each three of the quick simulation: on the pitch the same gap weighs more.
 * The normal career gets the very same setup back.
 */
export function sandboxRivalSetup(state: FreePlay, setup: TeamSetup): TeamSetup {
  const strength = sandboxStrength(state, setup.clubId, true);
  if (strength === undefined) return setup;
  const shift = Math.round(((strength - (CLUBS[setup.clubId]?.strength ?? 70)) * 2) / 3);
  if (!shift) return setup;
  const change = (player: Player) => {
    const next = { ...player };
    for (const key of RATINGS) next[key] = Math.max(20, Math.min(99, player[key] + shift));
    return next;
  };
  return {
    ...setup,
    players: setup.players.map(change),
    ...(setup.bench ? { bench: setup.bench.map(change) } : {}),
  };
}
