import type { CareerState } from "@/game/types";
import { isPlayableCareer } from "./career-hydration";
import { loadCareerMigration } from "./career-maintenance-loader";
import { loadLocalCareer, readLocalCareerTombstone } from "./offline/store";

/**
 * The career played on this device without an account, when it can be opened.
 * Only a reading: nothing of the guest's is changed, sent or removed here.
 */
export async function readGuestCareer(): Promise<CareerState | null> {
  try {
    if (await readLocalCareerTombstone(null)) return null;
    const stored = await loadLocalCareer(null);
    if (!stored) return null;
    const { migrateCareer } = await loadCareerMigration();
    const career = migrateCareer(stored);
    return isPlayableCareer(career) ? career : null;
  } catch {
    return null;
  }
}
