/** Tutorial progress is guidance only; it never authorizes currency rewards. */
import type { CareerState } from "./types";
import { firstMatchPlayed } from "./onboarding";

/** Derive verified lessons from durable career evidence; this never mutates or rewards a save. */
export function verifiedCareerLessons(
  career: Pick<
    CareerState,
    | "lineup"
    | "players"
    | "matchLog"
    | "round"
    | "season"
    | "results"
    | "clubId"
    | "trainingReports"
    | "scoutReports"
    | "transferredIn"
    | "financeLedger"
    | "world"
  >,
): Set<string> {
  const lessons = new Set<string>();
  if (firstMatchPlayed(career)) {
    lessons.add("prematch");
    lessons.add("match");
  }
  if (career.trainingReports?.length) lessons.add("training");
  if (career.scoutReports.length) lessons.add("scouting");
  if (career.transferredIn?.length) lessons.add("transfers");
  if (career.financeLedger?.some(({ kind }) => kind === "operacao")) {
    lessons.add("weekly-budget");
  }
  if (career.world?.memories.some(({ id }) => id.startsWith("coach-decision:"))) {
    lessons.add("coach-decisions");
  }
  return lessons;
}

/** @deprecated Use verifiedCareerLessons; kept for callers that used the old guidance name. */
export const practicedCareerLessons = verifiedCareerLessons;

/** The words of each lesson are in `src/i18n/tutorial-messages.ts`. */
export const TUTORIAL_CHAPTERS = [
  {
    id: "start",
    lessons: [
      { id: "club", to: "/club" },
      { id: "objectives", to: "/dashboard" },
    ],
  },
  {
    id: "team",
    lessons: [
      { id: "squad", to: "/squad" },
      { id: "tactics", to: "/tactics" },
    ],
  },
  {
    id: "first",
    lessons: [
      { id: "prematch", to: "/pre-jogo" },
      { id: "match", to: "/pre-jogo" },
    ],
  },
  {
    id: "season",
    lessons: [
      { id: "training", to: "/training" },
      { id: "scouting", to: "/scouting" },
      { id: "finances", to: "/finances" },
      { id: "contracts", to: "/squad" },
    ],
  },
  {
    id: "market",
    lessons: [
      { id: "transfers", to: "/transfers" },
      { id: "weekly-budget", to: "/finances" },
      { id: "league-table", to: "/league" },
    ],
  },
  {
    id: "plan",
    lessons: [
      { id: "cup-ties", to: "/cup" },
      { id: "coach-decisions", to: "/carreira" },
      { id: "coach-week", to: "/carreira" },
      { id: "board-expectations", to: "/board" },
      { id: "match-review", to: "/stats" },
      { id: "season-review", to: "/history" },
    ],
  },
] as const;

export type TutorialChapterId = (typeof TUTORIAL_CHAPTERS)[number]["id"];
export type TutorialLesson = (typeof TUTORIAL_CHAPTERS)[number]["lessons"][number];
export type TutorialLessonId = TutorialLesson["id"];

export interface TutorialProgress {
  completed: number;
  total: number;
  verified: number;
  reviewed: number;
  next: TutorialLesson | null;
}

/** Combine verified career evidence and manual review marks for presentation only. */
export function tutorialProgress(
  verified: ReadonlySet<string>,
  reviewed: ReadonlySet<string> = new Set(),
): TutorialProgress {
  const lessons = TUTORIAL_CHAPTERS.flatMap<TutorialLesson>((chapter) => chapter.lessons);
  const validIds = new Set<string>(lessons.map((lesson) => lesson.id));
  const verifiedIds = new Set([...verified].filter((id) => validIds.has(id)));
  const reviewedIds = new Set(
    [...reviewed].filter((id) => validIds.has(id) && !verifiedIds.has(id)),
  );
  const completed = new Set([...verifiedIds, ...reviewedIds]);
  return {
    completed: completed.size,
    total: lessons.length,
    verified: verifiedIds.size,
    reviewed: reviewedIds.size,
    next: lessons.find((lesson) => !completed.has(lesson.id)) ?? null,
  };
}

/** Parse only manual review marks from the tutorial's local guidance storage. */
export function parseReviewedTutorialLessons(value: unknown): Set<string> {
  const allowed = new Set<string>(
    TUTORIAL_CHAPTERS.flatMap<TutorialLesson>((chapter) => chapter.lessons).map(({ id }) => id),
  );
  return new Set(
    Array.isArray(value)
      ? value.filter((id): id is string => typeof id === "string" && allowed.has(id))
      : [],
  );
}

/** @deprecated Use parseReviewedTutorialLessons; the stored values are review marks, not proof. */
export const parseTutorialLessons = parseReviewedTutorialLessons;
