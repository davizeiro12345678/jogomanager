import type { AutoWeek } from "@/game/autoplay";
import type { CareerState } from "@/game/types";

type Play = (
  career: CareerState,
  weeks: number,
) => Promise<{ weeks: AutoWeek[]; state: CareerState }>;
export interface Moment {
  season: number;
  round: number;
}

/** A whole season fits in one call of the simulator. */
const SEASON = 60;

export const isBefore = (career: Moment, target: Moment) =>
  career.season < target.season || (career.season === target.season && career.round < target.round);

/**
 * Plays season after season up to the target. Stopping, a sack or a season that is
 * over earlier leaves the last whole step: what comes back can always be saved.
 */
export async function fastForward(
  career: CareerState,
  target: Moment,
  play: Play,
  { onSeason, stopped }: { onSeason: (season: number) => void; stopped: () => boolean },
): Promise<CareerState> {
  let state = career;
  while (!state.sacked && !stopped() && isBefore(state, target)) {
    onSeason(state.season);
    const last = state.season === target.season;
    const played = await play(state, last ? Math.min(SEASON, target.round - state.round) : SEASON);
    if (!played.weeks.length) break;
    state = played.state;
  }
  return state;
}
