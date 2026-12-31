import { worldFor } from "@/game/career-world";
import type { CareerState } from "@/game/types";

/** One talk per player and round; the stamp says which round he was heard in. */
export function talkedThisRound(career: CareerState, pid: string) {
  return (
    worldFor(career).relationships[pid]?.lastTalk ===
    `${career.clubId}:${career.season}:${career.round}`
  );
}

/** The fold of a player in the dressing room, so other blocks can lead to it. */
export const talkRowId = (pid: string) => `talk-${pid}`;

/** Opens his fold and puts the reader on it; false when his row is not on the page. */
export function openTalk(pid: string) {
  const row = document.getElementById(talkRowId(pid));
  if (!(row instanceof HTMLDetailsElement)) return false;
  row.open = true;
  row.querySelector("summary")?.focus();
  return true;
}
