/**
 * Guided first steps for a new manager, from the chosen club to the first
 * match. Pure: callers pass the career and which screens were visited. The
 * words of each step are in `src/i18n/first-steps-messages.ts`.
 */
import type { CareerState } from "./types";

export type OnboardingStepId = "club" | "squad" | "lineup" | "tactics" | "prematch" | "match";
export type OnboardingVisit = "squad" | "tactics" | "prematch";

export interface OnboardingStep {
  id: OnboardingStepId;
  to: "/new" | "/squad" | "/tactics" | "/pre-jogo";
  done: boolean;
}

export interface OnboardingProgress {
  steps: OnboardingStep[];
  doneCount: number;
  next: OnboardingStep | null;
  /** True once the first match has been played: the guide retires itself. */
  complete: boolean;
  /** Starters who can play today. */
  starters: number;
}

/** Players needed on the pitch for a valid starting eleven. */
export const STARTING_ELEVEN = 11;

type Source = Pick<
  CareerState,
  "lineup" | "players" | "matchLog" | "round" | "season" | "results" | "clubId"
>;

export function firstMatchPlayed(career: Source): boolean {
  if ((career.matchLog?.length ?? 0) > 0) return true;
  return career.results.some((r) => r.home === career.clubId || r.away === career.clubId);
}

export function availableStarters(career: Source): number {
  return career.lineup.filter((id) => {
    const p = career.players[id];
    return p !== undefined && p.injuryWeeks === 0 && !p.suspended;
  }).length;
}

export function onboardingProgress(
  career: Source,
  visited: ReadonlySet<OnboardingVisit>,
): OnboardingProgress {
  const played = firstMatchPlayed(career);
  const starters = availableStarters(career);
  const steps: OnboardingStep[] = [
    { id: "club", to: "/new", done: true },
    { id: "squad", to: "/squad", done: played || visited.has("squad") },
    { id: "lineup", to: "/squad", done: played || starters >= STARTING_ELEVEN },
    { id: "tactics", to: "/tactics", done: played || visited.has("tactics") },
    { id: "prematch", to: "/pre-jogo", done: played || visited.has("prematch") },
    { id: "match", to: "/pre-jogo", done: played },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const next = steps.find((s) => !s.done) ?? null;
  return { steps, doneCount, next, complete: played, starters };
}
