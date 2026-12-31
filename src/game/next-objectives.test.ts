import { describe, expect, it } from "vitest";
import { fillMessage } from "@/i18n/feature-messages";
import { MILESTONE_ORDER, objectivesMessages } from "@/i18n/objectives-messages";
import { careerMilestones } from "./achievements";
import { initCareer } from "./career";
import { HIGH_PRESSURE, hoursAway, nextObjectives, RETURN_REMINDER_HOURS } from "./next-objectives";
import { LEAGUES } from "./data/leagues";

const league = LEAGUES[0]!;
const fresh = () => initCareer(league.id, league.clubs[0]!.id, "Teste");

describe("next objectives", () => {
  it("lists at most three goals, including the board target and the next match", () => {
    const goals = nextObjectives(fresh());
    expect(goals.length).toBeLessThanOrEqual(3);
    expect(goals.map((g) => g.id)).toEqual(expect.arrayContaining(["board", "match"]));
  });
  it("puts board pressure first once it reaches 70", () => {
    const career = { ...fresh(), pressure: HIGH_PRESSURE };
    expect(nextObjectives(career)[0]!.id).toBe("pressure");
    expect(nextObjectives({ ...career, pressure: HIGH_PRESSURE - 1 })[0]!.id).not.toBe("pressure");
  });
});

describe("the words of the goals", () => {
  it("has a sentence for every career landmark, in the same order", () => {
    expect(careerMilestones(fresh()).map((m) => m.id)).toEqual(MILESTONE_ORDER);
    for (const lang of ["pt-BR", "en", "es"] as const)
      expect(objectivesMessages(lang).milestones.split("|")).toHaveLength(MILESTONE_ORDER.length);
  });
  it("fills every number a goal asks for", () => {
    const words = objectivesMessages("pt-BR");
    for (const goal of nextObjectives({ ...fresh(), pressure: HIGH_PRESSURE }, 9)) {
      if (goal.text === "milestone") continue;
      const sentence = fillMessage(`${words[goal.text]} ${words[`${goal.text}Hint`]}`, goal.values);
      expect(sentence).not.toMatch(/[{}]/);
    }
  });
});

it("has a sentence of its own for a target of first place", () => {
  for (const lang of ["pt-BR", "en", "es"] as const) {
    const words = objectivesMessages(lang);
    expect(words.keepFirst + words.reachFirst).not.toMatch(/[{}]/);
    expect(words.keepFirst).not.toBe(words.keep);
  }
});

describe("return reminder", () => {
  const now = Date.UTC(2026, 10, 3, 12);
  it("stays silent before 12 hours away", () => {
    expect(hoursAway(now - (RETURN_REMINDER_HOURS - 1) * 3_600_000, now)).toBeNull();
  });
  it("welcomes the player back after 12 hours", () => {
    expect(hoursAway(now - 12 * 3_600_000, now)).toBe(12);
    expect(hoursAway(now - 72 * 3_600_000, now)).toBe(72);
  });
  it("ignores missing or future timestamps", () => {
    expect(hoursAway(null, now)).toBeNull();
    expect(hoursAway(now + 1000, now)).toBeNull();
  });
});

describe("a round without a match", () => {
  it("keeps the board's goal and moves the round on instead of ending the season", () => {
    const career = fresh();
    const rest = {
      ...career,
      fixtures: career.fixtures.filter(
        (f) => f.round !== career.round || (f.home !== career.clubId && f.away !== career.clubId),
      ),
    };
    const goals = nextObjectives(rest, 9);
    expect(goals.map((g) => g.id)).toContain("board");
    expect(goals.map((g) => g.text)).not.toContain("season");
    expect(goals.find((g) => g.text === "rest")!.to).toBe("/temporada-automatica");
    expect(nextObjectives({ ...career, fixtures: [] }, 9).map((g) => g.text)).toContain("season");
  });
});

it("gives no place in the table before the first match", () => {
  const career = fresh();
  const board = (state: typeof career) => nextObjectives(state, 9).find((g) => g.id === "board")!;
  expect(board(career)).toMatchObject({ text: "finish", progress: null });
  const played = {
    ...career,
    fixtures: career.fixtures.map((f) =>
      f.round === 1 ? { ...f, homeGoals: 0, awayGoals: 0 } : f,
    ),
  };
  expect(["keep", "reach"]).toContain(board(played).text);
});
