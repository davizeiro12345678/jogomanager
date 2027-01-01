/** Pure reads of the club's money, shared by the pages that talk about it. */
import { formatMoney } from "@/game/economy";
import {
  type FinanceHorizon,
  type FinanceProjection,
  projectFinanceHorizon,
  projectWeeklyFinance,
} from "@/game/finance-forecast";
import { computeTable } from "@/game/season";
import type { CareerState } from "@/game/types";

/** €12,5M, and €248k for what one decimal of a million would round away. Without a sign. */
export function shortMoney(value: number, locale: string): string {
  const thousands = Math.round(Math.abs(value) * 1000);
  return thousands >= 1000
    ? formatMoney(Math.abs(value), 1, locale)
    : `€${thousands.toLocaleString(locale)}k`;
}

/** A week that is not won, from today's place in the table. */
export function weekOf(career: CareerState, homeGame: boolean): FinanceProjection {
  const place = computeTable(career).findIndex((row) => row.clubId === career.clubId) + 1;
  return projectWeeklyFinance(career, {
    position: place || career.objective,
    won: false,
    homeGame,
  });
}

export interface CashAhead {
  /** The next rounds of this season, eight at most; none once it is over. */
  weeks: FinanceHorizon["weeks"];
  /** The round that ends below zero, looking as far as the end of the season. */
  endsIn: number | null;
  /** There is nothing left to run out: the club already owes money. */
  overdrawn: boolean;
}

/** The saved calendar, home and away. The season ends before the forecast does. */
export function cashAhead(career: CareerState): CashAhead {
  const last = career.fixtures.reduce((round, fixture) => Math.max(round, fixture.round), 0);
  const left = last - career.round + 1;
  const overdrawn = career.finances.budget < 0;
  if (left < 1) return { weeks: [], endsIn: null, overdrawn };
  const { weeks } = projectFinanceHorizon(career, left);
  return {
    weeks: weeks.slice(0, 8),
    endsIn: overdrawn ? null : (weeks.find((week) => week.closingCash < 0)?.round ?? null),
    overdrawn,
  };
}

export type Expense = keyof FinanceProjection["costs"];

/** The first thing to look at when the money does not close. */
export function biggestExpense({ costs }: FinanceProjection): Expense {
  return (Object.keys(costs) as Expense[]).reduce((most, name) =>
    costs[name] > costs[most] ? name : most,
  );
}
