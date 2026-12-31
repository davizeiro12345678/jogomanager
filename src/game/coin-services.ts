/**
 * Career effects of coin services. Coins are charged by the server first; these
 * pure functions only change the player's own save afterwards.
 */
import {
  CONTRACT_MAX_YEARS,
  CONTRACT_RENEWAL_YEARS,
  INJURY_RECOVERY_WEEKS,
  STADIUM_UPGRADE_MAX_LEVEL,
  STADIUM_UPGRADE_RATE,
  YOUTH_BOOST_MAX_AGE,
  YOUTH_BOOST_POTENTIAL,
} from "@/lib/wallet-rules";

const POTENTIAL_CAP = 99;

/**
 * On the old development rules a player without saved potential trains with no fixed
 * ceiling, so writing one down could only hold him back: there is nothing to sell.
 */
function canRaiseCeiling(career: CareerState, player: Player): boolean {
  return (
    (career.developmentRulesVersion === 2 || player.potential !== undefined) &&
    growthCeiling(player) < POTENTIAL_CAP
  );
}

/** Youth players of the managed club who can still receive a potential boost. */
export function youthBoostCandidates(career: CareerState) {
  return Object.values(career.players)
    .filter(
      (p) =>
        p.clubId === career.clubId &&
        // A paid boost on a loaned player would leave with him.
        !p.loan &&
        p.age <= YOUTH_BOOST_MAX_AGE &&
        canRaiseCeiling(career, p),
    )
    .sort((a, b) => growthCeiling(b) - growthCeiling(a));
}

export function applyYouthBoost(career: CareerState, playerId: string): CareerState {
  const player = career.players[playerId];
  if (!player || player.clubId !== career.clubId || player.age > YOUTH_BOOST_MAX_AGE) return career;
  if (!canRaiseCeiling(career, player)) return career;
  const base = growthCeiling(player);
  return {
    ...career,
    players: {
      ...career.players,
      [playerId]: { ...player, potential: Math.min(POTENTIAL_CAP, base + YOUTH_BOOST_POTENTIAL) },
    },
  };
}

export function canUpgradeStadium(career: CareerState): boolean {
  return (career.stadiumUpgrades ?? 0) < STADIUM_UPGRADE_MAX_LEVEL;
}

export function applyStadiumUpgrade(career: CareerState): CareerState {
  if (!canUpgradeStadium(career)) return career;
  return {
    ...career,
    capacity: Math.round(career.capacity * (1 + STADIUM_UPGRADE_RATE)),
    stadiumUpgrades: (career.stadiumUpgrades ?? 0) + 1,
  };
}
import { CLUBS } from "./data/leagues";
import { computeTable, nextFixture } from "./season";
import { growthCeiling } from "./player-development";
import type { CareerState, Player } from "./types";

export function applyInjuryRecovery(career: CareerState, playerId: string): CareerState {
  const player = career.players[playerId];
  if (!player || player.injuryWeeks <= 0) return career;
  return {
    ...career,
    players: {
      ...career.players,
      [playerId]: {
        ...player,
        injuryWeeks: Math.max(0, player.injuryWeeks - INJURY_RECOVERY_WEEKS),
      },
    },
  };
}

export interface OpponentReport {
  opponentId: string;
  opponentName: string;
  round: number;
  atHome: boolean;
  position: number | null;
  form: ("V" | "E" | "D")[];
  goalsForAvg: number;
  goalsAgainstAvg: number;
  secondHalfGoalShare: number | null;
  strengthGap: number;
  /** Which sentence the card shows; the words live in service-messages.ts. */
  approach: "initiative" | "counter" | "even";
  advice: "attack" | "midfield" | "close" | "press";
}

const avg = (total: number, n: number) => (n > 0 ? Math.round((total / n) * 10) / 10 : 0);

export function opponentReport(career: CareerState): OpponentReport | null {
  const fixture = nextFixture(career);
  if (!fixture) return null;
  const atHome = fixture.home === career.clubId;
  const opponentId = atHome ? fixture.away : fixture.home;
  const played = career.fixtures.filter(
    (f) =>
      f.homeGoals !== null &&
      f.awayGoals !== null &&
      (f.home === opponentId || f.away === opponentId),
  );
  let gf = 0;
  let ga = 0;
  let goals = 0;
  let secondHalf = 0;
  const form: ("V" | "E" | "D")[] = [];
  for (const f of played) {
    const home = f.home === opponentId;
    const scored = (home ? f.homeGoals : f.awayGoals) ?? 0;
    const conceded = (home ? f.awayGoals : f.homeGoals) ?? 0;
    gf += scored;
    ga += conceded;
    form.push(scored > conceded ? "V" : scored === conceded ? "E" : "D");
    for (const e of f.events ?? []) {
      const theirs = (e.side === "home") === home && e.kind !== "vermelho";
      if (!theirs) continue;
      goals += 1;
      if (e.minute > 45) secondHalf += 1;
    }
  }
  const table = computeTable(career);
  const index = table.findIndex((row) => row.clubId === opponentId);
  const strengthGap = (CLUBS[opponentId]?.strength ?? 70) - (CLUBS[career.clubId]?.strength ?? 70);
  const goalsForAvg = avg(gf, played.length);
  const goalsAgainstAvg = avg(ga, played.length);
  const approach = strengthGap >= 4 ? "initiative" : strengthGap <= -4 ? "counter" : "even";
  const advice =
    goalsAgainstAvg >= 1.6
      ? "attack"
      : goalsForAvg >= 1.8
        ? "midfield"
        : strengthGap >= 4
          ? "close"
          : "press";
  return {
    opponentId,
    opponentName: CLUBS[opponentId]?.name ?? "Adversário",
    round: fixture.round,
    atHome,
    position: index >= 0 ? index + 1 : null,
    form: form.slice(-5),
    goalsForAvg,
    goalsAgainstAvg,
    secondHalfGoalShare: goals >= 3 ? Math.round((secondHalf / goals) * 100) : null,
    strengthGap,
    approach,
    advice,
  };
}

/** Players of the managed club whose contract can still be extended, shortest first. */
export function contractRenewalCandidates(career: CareerState) {
  return Object.values(career.players)
    .filter(
      (p) => p.clubId === career.clubId && !p.loan && (p.contractYears ?? 2) < CONTRACT_MAX_YEARS,
    )
    .sort((a, b) => (a.contractYears ?? 2) - (b.contractYears ?? 2) || b.ovr - a.ovr);
}

export function applyContractRenewal(career: CareerState, playerId: string): CareerState {
  const player = career.players[playerId];
  if (!player || player.clubId !== career.clubId || player.loan) return career;
  const years = player.contractYears ?? 2;
  if (years >= CONTRACT_MAX_YEARS) return career;
  return {
    ...career,
    players: {
      ...career.players,
      [playerId]: {
        ...player,
        contractYears: Math.min(CONTRACT_MAX_YEARS, years + CONTRACT_RENEWAL_YEARS),
      },
    },
  };
}
