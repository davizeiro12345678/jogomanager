import { advanceRoundAsync } from "@/game/simWorkerClient";
import type { MatchPerformance } from "@/game/career-round";
import type { CareerState } from "@/game/types";

/** The same round of the same career, however many times the save is read. */
function sameRound(a: CareerState, b: CareerState) {
  return (
    a.clubId === b.clubId &&
    a.season === b.season &&
    a.round === b.round &&
    a.managerName === b.managerName &&
    a.world?.seed === b.world?.seed
  );
}

/**
 * The career whose match stays on screen.
 *
 * The save is read again when the window gets the focus back, and hidden while a
 * write lands. Each reading is a new object, and a match built from it would
 * start over from the first minute. The match keeps the career it began with
 * until another round, club or manager takes its place.
 */
export function careerOnScreen(
  playing: CareerState | null,
  read: CareerState | null,
  { loading, over }: { loading: boolean; over: boolean },
): CareerState | null {
  if (!playing) return read;
  // Its own result was saved: the next round must not begin behind the report.
  if (over) return playing;
  if (!read) return loading ? playing : null;
  return sameRound(playing, read) ? playing : read;
}

/** Plays the rest of the round and saves it. Null when the career refused the save. */
export async function saveRound(
  career: CareerState,
  score: { hg: number; ag: number },
  performances: MatchPerformance[],
  update: (next: CareerState) => boolean,
): Promise<CareerState | null> {
  const next = await advanceRoundAsync(career, score, performances);
  return update(next) ? next : null;
}
