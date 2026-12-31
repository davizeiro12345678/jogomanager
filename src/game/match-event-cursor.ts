import type { MatchEventLog } from "./types";

/** Read a bounded chronological log using its absolute sequence, not its length.
 * Missing history cannot be replayed; a stale sequence must not replay events. */
export function unreadMatchEvents(
  history: readonly MatchEventLog[],
  sequence: number,
  cursor: number,
): readonly MatchEventLog[] {
  if (!Number.isSafeInteger(sequence) || !Number.isSafeInteger(cursor) || sequence <= cursor)
    return [];
  return history.slice(Math.max(0, history.length - (sequence - cursor)));
}
