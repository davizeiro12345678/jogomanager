import { LIVE_MATCH_CLOCK_SCALE } from "@/game/sim-contracts";

/** Game seconds by which every match is over, stoppage time included. */
const MATCH_OVER = 105 * 60;
/** Game seconds of delay left alone: half-time by itself holds the clock for 36. */
const LEVEL = 60;
const KICKOFF_KEY = "pfm.multiplayer-kickoff";

/**
 * How to show the match so that it is where the opponent's is: skip to the end,
 * play fast, or play normally. It repeats the same steps and never makes a score.
 */
export function catchUpPace(kickoff: number, now: number, played: number): "skip" | 8 | 1 {
  const due = ((now - kickoff) / 1000) * LIVE_MATCH_CLOCK_SCALE;
  if (due >= MATCH_OVER) return "skip";
  return due - played > LEVEL ? 8 : 1;
}

/**
 * When the match began, on this device's clock. `lobbyAt` is the last time this
 * page saw the room before the kick-off (0 if it never did): a device whose clock
 * is an hour fast must not skip a match that has just started. The answer is kept
 * for a reload, because a failed confirmation writes a new `updated_at`.
 */
export function kickoffTime(
  room: { id: string; updated_at: string },
  lobbyAt: number,
  now = Date.now(),
): number {
  try {
    const [id, at] = (sessionStorage.getItem(KICKOFF_KEY) ?? "").split("|");
    if (id === room.id && Number(at) > 0) return Number(at);
  } catch {
    // Without storage, the server's time below is used.
  }
  const kickoff = Math.min(now, Math.max(lobbyAt, Date.parse(room.updated_at) || now));
  try {
    sessionStorage.setItem(KICKOFF_KEY, `${room.id}|${kickoff}`);
  } catch {
    // The match only loses its place on a reload.
  }
  return kickoff;
}
