import type { CareerState } from "./types";

/**
 * Without a goalkeeper of its own the club cannot field a live match, and the window
 * may be shut. A loaned one goes back, so he does not count.
 */
export function keepsGoalkeeper(state: CareerState, playerId: string): boolean {
  if (state.players[playerId]?.pos !== "GK") return true;
  return Object.values(state.players).some(
    (p) => p.id !== playerId && p.clubId === state.clubId && p.pos === "GK" && !p.loan,
  );
}
