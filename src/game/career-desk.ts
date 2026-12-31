/**
 * What the manager's desk needs to know before the next match. Pure reads of
 * the save: nothing here changes it or draws a random number.
 */
import { FORMATIONS } from "./formations";
import { computeTable } from "./season";
import type { CareerState, Player } from "./types";

/** Below this condition a starter is worth a second look. */
export const TIRED_BELOW = 65;
const STARTERS = 11;

const isOut = (player: Player) => player.injuryWeeks > 0 || player.suspended;

export interface MatchReadiness {
  /** The one thing to say first: someone is out, the eleven is short, has no goalkeeper, or is tired. */
  verdict: "out" | "short" | "keeper" | "tired" | "ready";
  available: number;
  missing: number;
  out: Player[];
  tired: Player[];
}

export function matchReadiness(career: Pick<CareerState, "lineup" | "players">): MatchReadiness {
  const starters = career.lineup
    .map((id) => career.players[id])
    .filter((player) => player !== undefined);
  const out = starters.filter(isOut);
  const tired = starters.filter((player) => !isOut(player) && player.condition < TIRED_BELOW);
  const missing = Math.max(0, STARTERS - starters.length);
  // The match refuses to start without one; it is said before the coach gets there.
  const keeper = starters.some((player) => player.pos === "GK");
  return {
    verdict: out.length
      ? "out"
      : missing
        ? "short"
        : !keeper
          ? "keeper"
          : tired.length
            ? "tired"
            : "ready",
    available: starters.length - out.length,
    missing,
    out,
    tired,
  };
}

export interface SeasonStanding {
  /** Place in the table, or null while the club is not in it. */
  position: number | null;
  points: number;
  onTarget: boolean;
  /** Before the first match the order of the table says nothing about the club. */
  started: boolean;
}

export function seasonStanding(career: CareerState): SeasonStanding {
  const table = computeTable(career);
  const index = table.findIndex((row) => row.clubId === career.clubId);
  if (index < 0) return { position: null, points: 0, onTarget: false, started: false };
  return {
    position: index + 1,
    points: table[index]!.pts,
    onTarget: index + 1 <= career.objective,
    started: recentMatches(career, 1).length > 0,
  };
}

export function squadAvailability(players: readonly Player[]) {
  return {
    injured: players.filter((player) => player.injuryWeeks > 0).length,
    suspended: players.filter((player) => player.suspended).length,
    // Someone both injured and suspended is missing once, not twice.
    available: players.filter((player) => !isOut(player)).length,
  };
}

export interface RecentMatch {
  round: number;
  rivalId: string;
  atHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  result: "V" | "E" | "D";
}

/** The club's last results, newest first, each read from the club's side. */
export function recentMatches(
  career: Pick<CareerState, "clubId" | "results">,
  limit: number,
): RecentMatch[] {
  return career.results
    .filter((match) => match.home === career.clubId || match.away === career.clubId)
    .slice(-limit)
    .reverse()
    .map((match) => {
      const atHome = match.home === career.clubId;
      const goalsFor = atHome ? match.hg : match.ag;
      const goalsAgainst = atHome ? match.ag : match.hg;
      return {
        round: match.round,
        rivalId: atHome ? match.away : match.home,
        atHome,
        goalsFor,
        goalsAgainst,
        result: goalsFor > goalsAgainst ? "V" : goalsFor === goalsAgainst ? "E" : "D",
      };
    });
}

/**
 * Who can come in for the starter in this slot: available reserves of the
 * club, the slot's own sector first, then by overall.
 */
export function replacementsFor(career: CareerState, slot: number): Player[] {
  const starter = career.players[career.lineup[slot] ?? ""];
  const sector = starter?.pos ?? FORMATIONS[career.tactics.formation][slot]?.pos;
  const starters = new Set(career.lineup);
  const fits = (player: Player) => (player.pos === sector ? 0 : 1);
  return Object.values(career.players)
    .filter(
      (player) => player.clubId === career.clubId && !starters.has(player.id) && !isOut(player),
    )
    .sort((a, b) => fits(a) - fits(b) || b.ovr - a.ovr);
}

/** Puts a reserve in a starter's place; the starter takes the reserve's seat. */
export function swapStarter(career: CareerState, outId: string, inId: string): CareerState {
  const slot = career.lineup.indexOf(outId);
  if (slot < 0 || career.lineup.includes(inId)) return career;
  const lineup = [...career.lineup];
  lineup[slot] = inId;
  return { ...career, lineup, bench: career.bench.map((id) => (id === inId ? outId : id)) };
}
