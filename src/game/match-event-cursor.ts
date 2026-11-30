import type { MatchEventLog } from "./types";

/**
 * Read a bounded chronological log using the sequence attached to that log.
 * The first snapshot can contain kickoff even though it has sequence zero.
 * Missing history cannot be replayed; a stale sequence must not replay events.
 */
export function unreadMatchEvents(
  history: readonly MatchEventLog[],
  sequence: number,
  cursor: number | null,
): readonly MatchEventLog[] {
  if (!Number.isSafeInteger(sequence) || sequence < 0) return [];
  if (cursor === null) return history.slice();
  if (!Number.isSafeInteger(cursor) || cursor < 0 || sequence <= cursor) return [];
  return history.slice(Math.max(0, history.length - (sequence - cursor)));
}
