import type { ChoiceEffect } from "@/content/cutscenes";
import { CLUBS } from "@/game/data/leagues";
import { seasonStanding } from "@/game/career-desk";
import { nextFixture } from "@/game/season";
import type { CareerState } from "@/game/types";
import { detectUnhappy } from "@/game/unhappy";
import { fillMessage } from "@/i18n/feature-messages";
import type { PRESS_TOPICS, PressMessages } from "@/i18n/press-messages";

type Topic = (typeof PRESS_TOPICS)[number];
export type Effect = Pick<ChoiceEffect, "morale" | "approval" | "fanApproval" | "pressure">;

export interface PressQuestion {
  id: Topic;
  /** Which of the three journalists asks. */
  by: 0 | 1 | 2;
  text: string;
  answers: { text: string; effect: Effect }[];
}

/** What each answer moves, in the order confident, careful, provocative. */
export const EFFECTS: Readonly<Record<Topic, readonly [Effect, Effect, Effect]>> = {
  momento: [
    { morale: 4, fanApproval: 4, pressure: 2 },
    { approval: 3, pressure: -2 },
    { morale: 2, fanApproval: 5, pressure: 5, approval: -2 },
  ],
  craque: [
    { morale: 5, pressure: 2 },
    { morale: 2, approval: 2 },
    { morale: 3, fanApproval: 4, pressure: 4 },
  ],
  lesao: [
    { morale: 3, fanApproval: 2 },
    { approval: 3, pressure: -3 },
    { approval: -4, fanApproval: -2, pressure: 3 },
  ],
  rival: [
    { morale: 3, fanApproval: 4, pressure: 3 },
    { approval: 2, pressure: -1 },
    { fanApproval: 7, pressure: 8, morale: 2 },
  ],
  objetivo: [
    { fanApproval: 4, pressure: 2 },
    { approval: 4, pressure: -2 },
    { approval: -3, fanApproval: 2, pressure: 4 },
  ],
  vestiario: [
    { morale: 4, approval: 2 },
    { morale: 2, approval: 3, pressure: -2 },
    { morale: -2, fanApproval: 3, pressure: 3 },
  ],
};

/** Up to five questions about what is really going on at the club. */
export function pressDeck(career: CareerState, words: PressMessages): PressQuestion[] {
  const players = Object.values(career.players);
  const star = players.reduce((b, p) => (p.ovr > b.ovr ? p : b), players[0]!);
  const injured = players.filter((p) => p.injuryWeeks > 0).length;
  const unhappy = detectUnhappy(career)[0];
  const fixture = nextFixture(career);
  const rivalId = fixture && (fixture.home === career.clubId ? fixture.away : fixture.home);
  const { position, started, onTarget } = seasonStanding(career);
  const streak = career.streak ?? 0;

  const ask = (
    id: Topic,
    by: 0 | 1 | 2,
    text: string,
    values: Record<string, string | number> = {},
  ): PressQuestion => ({
    id,
    by,
    text: fillMessage(text, values),
    answers: words[id]
      .split("|")
      .map((answer, i) => ({ text: fillMessage(answer, values), effect: EFFECTS[id][i]! })),
  });

  return [
    ask("momento", 0, streak >= 2 ? words.winning : streak <= -2 ? words.losing : words.moment, {
      n: Math.abs(streak),
    }),
    star && ask("craque", 1, words.star, { star: star.name }),
    injured && ask("lesao", 2, words.injured, { n: injured }),
    ask("rival", 0, words.opponent, {
      rival: (rivalId && CLUBS[rivalId]?.name) || words.someRival,
    }),
    ask(
      "objetivo",
      1,
      !position
        ? words.noPlace
        : !started
          ? words.starting
          : onTarget
            ? words.onTarget
            : words.offTarget,
      { n: started && position ? position : career.objective },
    ),
    unhappy &&
      ask("vestiario", 2, words.gossip, { name: career.players[unhappy.pid]?.name ?? "—" }),
  ]
    .filter((q): q is PressQuestion => Boolean(q))
    .slice(0, 5);
}
