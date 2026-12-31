import { fillVacancy } from "./career-lineup";
import type { CareerState } from "./types";

export { keepsGoalkeeper } from "./keeps-goalkeeper";

type Squad = Pick<
  CareerState,
  "players" | "lineup" | "bench" | "offers" | "promises" | "rejectedOffers" | "brokenPromises"
>;

/**
 * The squad without a player who left. A reserve takes his place in the eleven, so
 * nobody else changes position, and what was open with him (offers, promises and
 * complaints) leaves too.
 */
export function squadWithout(state: CareerState, playerId: string): Squad {
  const players = { ...state.players };
  delete players[playerId];
  const lineup = fillVacancy(
    state.lineup,
    playerId,
    Object.values(players).filter((player) => player.clubId === state.clubId),
    state.tactics.formation,
    state,
  );
  const others = (ids: string[] | undefined) => (ids ?? []).filter((id) => id !== playerId);
  return {
    players,
    lineup,
    bench: others(state.bench).filter((id) => !lineup.includes(id)),
    offers: (state.offers ?? []).filter((offer) => offer.playerId !== playerId),
    promises: (state.promises ?? []).filter((promise) => promise.pid !== playerId),
    rejectedOffers: others(state.rejectedOffers),
    brokenPromises: others(state.brokenPromises),
  };
}
