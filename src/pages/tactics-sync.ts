import type { SyncState } from "@/hooks/useCareer";
import type { TacticsMessages } from "@/i18n/tactics-messages";

const WORDS = {
  local: "saved",
  syncing: "syncing",
  synced: "synced",
  pending: "pending",
  offline: "offline",
} as const satisfies Record<SyncState, keyof TacticsMessages>;

/** Where the plan is kept right now. A save in progress comes first. */
export const tacticsSyncMessage = (sync: SyncState, saving: boolean, words: TacticsMessages) =>
  words[saving ? "saving" : WORDS[sync]];
