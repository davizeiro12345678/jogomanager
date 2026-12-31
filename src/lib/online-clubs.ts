import { CLUBS } from "@/game/data/leagues";
import { MORE_LEAGUE_IDS } from "@/game/data/more-leagues";

/**
 * Clubs a match against another person accepts. Another request may have loaded the late
 * leagues into this same server, so their clubs are refused by name and not by absence.
 */
export const isOnlineClub = (clubId: string) =>
  Object.hasOwn(CLUBS, clubId) && !MORE_LEAGUE_IDS.has(CLUBS[clubId]?.league ?? "");
