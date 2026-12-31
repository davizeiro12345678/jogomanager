/**
 * Turns the current season and career records into a short list of clear
 * next goals. Presentation only: it never changes the save.
 */
import { careerMilestones } from "./achievements";
import { CLUBS } from "./data/leagues";
import { computeTable, nextFixture, restsThisRound } from "./season";
import type { CareerState } from "./types";

export type ObjectiveRoute =
  "/pre-jogo" | "/league" | "/conquistas" | "/board" | "/temporada-automatica";

/** The words of each goal are in objectives-messages.ts, under `text`. */
export interface NextObjective {
  id: "pressure" | "board" | "match" | "milestone" | "season";
  text: "pressure" | "keep" | "reach" | "match" | "season" | "rest" | "finish" | "milestone";
  values: Record<string, string | number>;
  /** Which career landmark, when the goal is one. */
  milestone?: string;
  /** 0..1 progress toward the goal, when it can be measured. */
  progress: number | null;
  to: ObjectiveRoute;
}

/** Board pressure at or above this level becomes the first objective. */
export const HIGH_PRESSURE = 70;
/** Hours away before a "welcome back" reminder is shown. */
export const RETURN_REMINDER_HOURS = 12;

export function nextObjectives(career: CareerState, limit = 3): NextObjective[] {
  const list: NextObjective[] = [];
  const table = computeTable(career);
  const myIndex = table.findIndex((row) => row.clubId === career.clubId);
  const pos = myIndex + 1;
  const target = Math.max(1, Math.min(table.length || 1, career.objective || 1));
  const lastRound = career.fixtures.reduce((max, f) => Math.max(max, f.round), 0);
  const roundsLeft = Math.max(0, lastRound - career.round + 1);
  const fixture = nextFixture(career);
  const rests = restsThisRound(career);

  const pressure = career.pressure ?? 0;
  if (pressure >= HIGH_PRESSURE && !career.sacked) {
    list.push({
      id: "pressure",
      text: "pressure",
      values: { n: Math.round(pressure) },
      progress: Math.max(0, Math.min(1, (100 - pressure) / 100)),
      to: "/board",
    });
  }

  if (pos > 0 && (fixture || rests)) {
    const mine = table[myIndex]!;
    const kept = pos <= target;
    // Before the first match the table is only the alphabet.
    const started = table.some((row) => row.p > 0);
    const gap = Math.max(1, (table[target - 1]?.pts ?? mine.pts) - mine.pts + 1);
    list.push({
      id: "board",
      text: !started ? "finish" : kept ? "keep" : "reach",
      values: { target, pos, gap, left: roundsLeft },
      progress: !started
        ? null
        : kept
          ? 1
          : Math.max(0, Math.min(1, 1 - (pos - target) / Math.max(1, table.length - target))),
      to: "/league",
    });
  }

  if (fixture) {
    const rival = fixture.home === career.clubId ? fixture.away : fixture.home;
    list.push({
      id: "match",
      text: "match",
      values: { club: CLUBS[rival]?.name ?? rival, n: fixture.round },
      progress: null,
      to: "/pre-jogo",
    });
  } else if (rests) {
    list.push({
      id: "season",
      text: "rest",
      values: { n: career.round },
      progress: null,
      to: "/temporada-automatica",
    });
  } else {
    list.push({ id: "season", text: "season", values: {}, progress: 1, to: "/league" });
  }

  const milestone = careerMilestones(career)
    .filter((m) => m.target > 0 && m.value < m.target)
    .sort((a, b) => b.value / b.target - a.value / a.target)[0];
  if (milestone) {
    list.push({
      id: "milestone",
      text: "milestone",
      milestone: milestone.id,
      values: { n: milestone.target, left: milestone.target - milestone.value },
      progress: milestone.value / milestone.target,
      to: "/conquistas",
    });
  }

  return list.slice(0, limit);
}

/** Hours since the last visit, when that is long enough to greet the player again. */
export function hoursAway(lastVisitMs: number | null, nowMs: number): number | null {
  if (lastVisitMs === null || !Number.isFinite(lastVisitMs) || lastVisitMs > nowMs) return null;
  const hours = Math.floor((nowMs - lastVisitMs) / 3_600_000);
  return hours < RETURN_REMINDER_HOURS ? null : hours;
}
