import { evaluateAchievements } from "@/game/achievements";
import { initCareer } from "@/game/career";
import type { CareerState } from "@/game/types";

/**
 * What an attested save earns. A start says nothing about records, pressure or past clubs, so it
 * earns what a new career has and never what it claims. That includes a start attested before a
 * correction of the calendar, which no longer matches today's.
 */
export function earnedAchievements(saved: CareerState): string[] {
  const start = saved.season === 1 && saved.round === 1 && !saved.results.length;
  return evaluateAchievements(
    start
      ? initCareer(saved.leagueId, saved.clubId, saved.managerName)
      : { ...saved, achievements: [] },
  );
}
