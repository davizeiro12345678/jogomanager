/** What the club needs from its manager, the most urgent first. Pure reads of the save. */
import { seasonStanding } from "@/game/career-desk";
import { CLUBS } from "@/game/data/leagues";
import { type FinanceProjection, projectWeeklyFinance } from "@/game/finance-forecast";
import { nextFixture } from "@/game/season";
import type { CareerState, Player, TransferOffer } from "@/game/types";
import { detectUnhappy } from "@/game/unhappy";
import { stillOpen } from "./open-offers";

type Weight = { tone: "bad" | "warn" | "neutral"; urgency: number };

export type Attention = Weight &
  (
    | { kind: "money"; week: FinanceProjection }
    | { kind: "board" }
    | { kind: "offers"; offers: TransferOffer[] }
    | { kind: "unhappy" | "absent" | "contracts"; players: Player[] }
  );

/** Trust under which people stop being happy: the colour of the figure and the warning agree. */
export const TRUST = { good: 55, warn: 35 };
/** At 100 the manager is dismissed. */
const HIGH_PRESSURE = 70;

const bad = (urgency: number): Weight => ({ tone: "bad", urgency });
const warn = (urgency: number): Weight => ({ tone: "warn", urgency });

/**
 * The scale: 7 the job, 6 money that does not last, 5 what ends this round or a
 * serious complaint, then what can wait. Who starts the next match is left out:
 * that is the first thing the dashboard says.
 */
export function clubAttention(career: CareerState): Attention[] {
  const list: Attention[] = [];
  const squad = Object.values(career.players).filter((p) => p.clubId === career.clubId);

  const fixture = nextFixture(career);
  const week = projectWeeklyFinance(career, {
    position: seasonStanding(career).position ?? career.objective,
    won: false,
    homeGame: fixture?.home === career.clubId,
    played: Boolean(fixture),
  });
  if (week.risk !== "estável")
    list.push({ kind: "money", week, ...(week.risk === "crítico" ? bad(6) : warn(3)) });

  const cornered = career.pressure >= HIGH_PRESSURE || career.approval < TRUST.warn;
  if (cornered || career.approval < TRUST.good)
    list.push({ kind: "board", ...(cornered ? bad(7) : warn(4)) });

  const offers = career.offers
    .filter(
      (offer) => stillOpen(career, offer) && career.players[offer.playerId] && CLUBS[offer.clubId],
    )
    .sort((a, b) => a.expiresRound - b.expiresRound || b.amount - a.amount);
  if (offers[0])
    list.push({
      kind: "offers",
      offers,
      ...warn(offers[0].expiresRound <= career.round ? 5 : 3),
    });

  const complaints = detectUnhappy(career).flatMap(({ pid, level }) => {
    const player = career.players[pid];
    return player ? [{ player, level }] : [];
  });
  if (complaints.length)
    list.push({
      kind: "unhappy",
      players: complaints.map(({ player }) => player),
      ...warn(complaints.some(({ level }) => level === 3) ? 5 : 2),
    });

  const absent = squad.filter((p) => p.injuryWeeks > 0 || p.suspended);
  if (absent.length)
    list.push({
      kind: "absent",
      players: absent.sort((a, b) => b.ovr - a.ovr),
      ...warn(2),
    });

  const ending = squad.filter((p) => !p.loan && (p.contractYears ?? 2) <= 1);
  if (ending.length)
    list.push({
      kind: "contracts",
      players: ending.sort((a, b) => b.ovr - a.ovr),
      tone: "neutral",
      urgency: 1,
    });

  return list.sort((a, b) => b.urgency - a.urgency);
}
