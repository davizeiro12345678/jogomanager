import { loadMoreLeagues, MORE_LEAGUE_IDS } from "@/game/data/more-leagues";
import type { CareerState } from "@/game/types";

type LeagueOfSave = Pick<CareerState, "leagueId" | "regionalLeagueId" | "leagueClubs">;
/** The backend's own leagues: `ensureImportedLeague` finds one that is no longer offered. */
const IMPORTED = /^(?:af|sdb)\d+$/;

/**
 * Brings every league a save plays in before the save is opened, and throws when one
 * cannot be had. A league that is not here is read as the first one of the list: the
 * career would open in another championship and be saved like that.
 */
export async function bringSaveLeagues(career: LeagueOfSave): Promise<void> {
  const used = [career.leagueId, career.regionalLeagueId, ...Object.keys(career.leagueClubs ?? {})];
  try {
    await loadMoreLeagues();
  } catch (error) {
    // A career that needs none of them still opens without internet.
    if (used.some((id) => id !== undefined && MORE_LEAGUE_IDS.has(id))) throw error;
  }
  if (!IMPORTED.test(career.leagueId)) return;
  const { ensureImportedLeague } = await import("@/lib/db-catalog");
  if (!(await ensureImportedLeague(career.leagueId)))
    throw new Error(`A liga ${career.leagueId} não pôde ser carregada.`);
}
