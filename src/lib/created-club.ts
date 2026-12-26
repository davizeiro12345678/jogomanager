import type { CareerState } from "@/game/types";
import { readMyClub } from "./my-club-storage";

/** The club takes part in this career, even when its manager works elsewhere now. */
function takesPart(career: CareerState, clubId: string): boolean {
  return (
    career.clubId === clubId ||
    career.fixtures.some((match) => match.home === clubId || match.away === clubId) ||
    Object.values(career.leagueClubs ?? {}).some((ids) => ids.includes(clubId))
  );
}

/**
 * Makes sure that the club a career was founded with exists in this browser.
 * The save carries it, so the career opens on another device too. A save from
 * before that takes the club from the browser it was created in.
 */
export async function openCreatedClub(career: CareerState): Promise<CareerState> {
  try {
    const stored = readMyClub();
    const created = career.createdClub ?? (stored && takesPart(career, stored.id) ? stored : null);
    if (!created) return career;
    const { ensureCreatedClub } = await import("./world");
    if (!ensureCreatedClub(created) || career.createdClub) return career;
    return { ...career, createdClub: created };
  } catch {
    // The career still opens; only its club may be missing.
    return career;
  }
}
