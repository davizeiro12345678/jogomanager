import { MORE_LEAGUE_IDS } from "@/game/data/more-leagues";
import type { Club } from "@/game/types";

/**
 * Clubs a match against another person accepts. Another request may have loaded the late
 * leagues into this same server, so their clubs are refused by name and not by absence.
 * The catalogue is an argument: whoever asks decides when that weight is loaded.
 */
export const isOnlineClub = (clubs: Record<string, Club>, clubId: string) =>
  Object.hasOwn(clubs, clubId) && !MORE_LEAGUE_IDS.has(clubs[clubId]?.league ?? "");
