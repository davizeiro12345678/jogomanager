import { getLeague } from "./data/leagues";
import { leagueClubIds } from "./pyramid";
import { makeRng } from "./rng";
import type { CareerState, Fixture, TableRow } from "./types";
import { serieCGroups, singleRound } from "./competition-brazil";
import { leagueTable } from "./standings";

/** marcador de folga usado quando a divisão tem número ímpar de clubes */
const BYE = "__bye__";

export function generateFixtures(leagueId: string, seed: string, clubIds?: string[]): Fixture[] {
  const clubs = clubIds?.length ? [...clubIds] : getLeague(leagueId).clubs.map((c) => c.id);
  const groups = serieCGroups(leagueId, clubs);
  if (groups)
    return groups
      .flatMap((group, i) => roundRobin(group, `${seed}-${i}`, false))
      .sort((a, b) => a.round - b.round);
  return roundRobin(clubs, seed, singleRound(leagueId, clubs.length));
}

function roundRobin(clubs: string[], seed: string, single: boolean): Fixture[] {
  const rnd = makeRng(`fix-${seed}`);
  const list = [...clubs];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j]!, list[i]!];
  }
  // número ímpar de clubes: um time folga a cada rodada
  if (list.length % 2 === 1) list.push(BYE);

  const n = list.length;
  const rounds: Fixture[] = [];
  const rotation = [...list];
  const half = n / 2;

  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < half; i++) {
      const a = rotation[i]!;
      const b = rotation[n - 1 - i]!;
      if (a === BYE || b === BYE) continue;
      // Clubs move one place per round, so the side follows the place. Counting the
      // round in as well kept a club on one side for the whole first half.
      const homeFirst = (i === 0 ? r : i) % 2 === 0;
      rounds.push({
        round: r + 1,
        home: homeFirst ? a : b,
        away: homeFirst ? b : a,
        homeGoals: null,
        awayGoals: null,
      });
    }
    // The first club remains fixed. Rotate the remaining slots in place,
    // preserving the exact draw order without three arrays per round.
    const last = rotation[n - 1]!;
    for (let index = n - 1; index > 1; index--) rotation[index] = rotation[index - 1]!;
    rotation[1] = last;
  }

  if (!single) {
    const firstLegCount = rounds.length;
    for (let index = 0; index < firstLegCount; index++) {
      const first = rounds[index]!;
      rounds.push({
        round: first.round + (n - 1),
        home: first.away,
        away: first.home,
        homeGoals: null,
        awayGoals: null,
      });
    }
  }
  return rounds;
}

export function computeTable(state: CareerState): TableRow[] {
  return leagueTable(state.leagueId, leagueClubIds(state), state.fixtures);
}

export function nextFixture(state: CareerState): Fixture | undefined {
  return state.fixtures.find(
    (f) => f.round === state.round && (f.home === state.clubId || f.away === state.clubId),
  );
}

/** The club has no match this round, but its season goes on. */
export function restsThisRound(state: CareerState): boolean {
  return !nextFixture(state) && state.fixtures.some((f) => f.round >= state.round);
}

export function roundFixtures(state: CareerState, round: number): Fixture[] {
  return state.fixtures.filter((f) => f.round === round);
}
