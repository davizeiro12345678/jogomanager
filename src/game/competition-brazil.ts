/** Who plays Série D and the Copa do Brasil: the places of the states and the draw of the groups. */
import { FEDERATIONS } from "./data/federations";
import { CLUBS, LEAGUES } from "./data/leagues";
import { SERIE_D_GROUPS, SERIE_D_IDS } from "./data/serie-d";
import { makeRng } from "./rng";
import type { CupPhase, CupTie } from "./types";

/** Key of a place in Série D; the group is only known after the draw. */
export const SERIE_D_ENTRY = "league:bra-serie-d";

let states: { size: number; last: unknown; of: Map<string, string> } | undefined;
/** The state of a Brazilian club. State championships can arrive after the first question. */
export function stateOf(clubId: string): string | undefined {
  const last = LEAGUES[LEAGUES.length - 1];
  if (!states || states.size !== LEAGUES.length || states.last !== last) {
    const of = new Map<string, string>();
    const league = new Map(LEAGUES.map((l) => [l.id, l]));
    for (const { uf, leagueId, clubs } of FEDERATIONS) {
      for (const id of clubs) of.set(id, uf);
      for (const club of league.get(leagueId)?.clubs ?? []) of.set(club.id, uf);
    }
    SERIE_D_IDS.forEach((id, g) =>
      league.get(id)?.clubs.forEach((club, i) => {
        const uf = SERIE_D_GROUPS[g]?.[i]?.slice(-2);
        if (uf && !of.has(club.id)) of.set(club.id, uf);
      }),
    );
    states = { size: LEAGUES.length, last, of };
  }
  return states.of.get(clubId);
}

const order = new Map(FEDERATIONS.map((f, i) => [f.uf, i]));
const place = (id: string) => order.get(stateOf(id) ?? "") ?? FEDERATIONS.length;
/** From north to south, then by id: the same order everywhere. */
const byRegion = (clubs: readonly string[]) =>
  [...clubs].sort((a, b) => place(a) - place(b) || a.localeCompare(b));

/** Série C from 2028 on: 28 clubs in two groups of 14, north and south, inside the same league. */
export function serieCGroups(leagueId: string, clubs: readonly string[]): string[][] | null {
  if (leagueId !== "bra3" || clubs.length < 28) return null;
  const sorted = byRegion(clubs);
  return [sorted.slice(0, sorted.length / 2), sorted.slice(sorted.length / 2)];
}

/** Each club meets the others once: Série C with 20 or 24 clubs (CBF) and the Capixaba. */
export const singleRound = (leagueId: string, clubs: number) =>
  leagueId === "x5686" || (leagueId === "bra3" && clubs < 28);

const GROUP = 6;
const MAX_PER_STATE = 3;

/**
 * New groups every year: neighbouring states together, at most three clubs of one state
 * in a group. There is no luck in it, so page and Worker always agree.
 */
export function drawSerieDGroups(clubs: readonly string[]): string[][] {
  const sorted = byRegion(clubs);
  const groups: string[][] = SERIE_D_IDS.map(() => []);
  // Two neighbouring groups at a time, dealt one by one, so a state spreads over both.
  sorted.forEach((id, i) => {
    const pair = Math.floor(i / (GROUP * 2)) * 2;
    groups[Math.min(pair + (i % 2), groups.length - 1)]!.push(id);
  });
  const count = (group: string[], uf: string | undefined) =>
    group.filter((id) => stateOf(id) === uf).length;
  for (let swaps = 0; swaps < clubs.length; swaps++) {
    const full = groups.findIndex((g) =>
      g.some((id) => stateOf(id) && count(g, stateOf(id)) > MAX_PER_STATE),
    );
    if (full < 0) break;
    const from = groups[full]!;
    const out = from.find((id) => stateOf(id) && count(from, stateOf(id)) > MAX_PER_STATE)!;
    const near = groups
      .map((group, i) => ({ group, far: Math.abs(i - full) }))
      .filter(({ group, far }) => far && count(group, stateOf(out)) < MAX_PER_STATE)
      .sort((a, b) => a.far - b.far)
      .flatMap(({ group }) => group.map((id) => ({ group, id })))
      .find(({ id }) => count(from, stateOf(id)) < MAX_PER_STATE);
    if (!near) break;
    from[from.indexOf(out)] = near.id;
    near.group[near.group.indexOf(near.id)] = out;
  }
  return groups;
}

/**
 * Copa do Brasil, regulations of 2026 and 2027: who enters in each phase, how many clubs play
 * it and in how many matches. Série A enters in the fifth, on two legs until the semi-finals.
 */
export function copaDoBrasilPhases(year: number): CupPhase[] {
  const [low, second] = year > 2026 ? [40, 80] : [28, 88];
  return [
    { enter: "state-low", size: low, legs: 1 },
    { enter: "state", size: second, legs: 1 },
    { enter: "champions", size: 48, legs: 1 },
    { enter: null, size: 24, legs: 1 },
    { enter: "serieA", size: 32, legs: 2 },
    { enter: null, size: 16, legs: 2 },
    { enter: null, size: 8, legs: 2 },
    { enter: null, size: 4, legs: 2 },
    { enter: null, size: 2, legs: 1 },
  ];
}

const strength = (id: string) => CLUBS[id]?.strength ?? 0;
/** The game has no CBF ranking of clubs: strength takes its place, then the id. */
const strongest = (clubs: readonly string[]) =>
  [...clubs].sort((a, b) => strength(b) - strength(a) || a.localeCompare(b));

/**
 * Everyone in the order they enter: weakest of the states, other states, champions, Série A.
 * None when the catalogue does not have enough clubs; the cup is then a single bracket.
 */
export function copaDoBrasilField(
  year: number,
  serieA: readonly string[],
  states: readonly string[],
  champions: readonly string[],
  others: readonly string[],
): string[] | null {
  const [first, second, third] = copaDoBrasilPhases(year);
  const lowest = first!.size;
  const middle = second!.size - lowest / 2;
  const direct = third!.size - second!.size / 2;
  const used = new Set(serieA);
  const take = (clubs: readonly string[], count: number) => {
    const taken = clubs.filter((id) => !used.has(id)).slice(0, count);
    for (const id of taken) used.add(id);
    return taken;
  };
  // Regional cups are not in the game; the best of Série B take the places of their champions.
  const late = take(champions, direct);
  const field = take(strongest(states), lowest + middle);
  field.push(...take(strongest(others), lowest + middle - field.length));
  if (serieA.length !== 20 || late.length < direct || field.length < lowest + middle) return null;
  const weakest = strongest(field).reverse();
  return [...weakest.slice(0, lowest), ...weakest.slice(lowest), ...late, ...serieA];
}

/** The draw of a phase. Clubs of one state do not meet in the first two (article 14). */
export function drawCupPhase(
  clubs: readonly string[],
  phase: number,
  round: number,
  season: number,
): CupTie[] {
  const rnd = makeRng(`copa-do-brasil-${season}-${phase}`);
  const pool = [...clubs].sort();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const half = pool.length / 2;
  // When Série A comes in, the 16 best meet the other 16.
  const seeded = phase === 4 ? new Set(strongest(pool).slice(0, half)) : null;
  const homes = seeded ? pool.filter((id) => !seeded.has(id)) : pool.slice(0, half);
  const aways = seeded ? pool.filter((id) => seeded.has(id)) : pool.slice(half);
  const clash = (a: number, b = a) =>
    phase < 2 && stateOf(homes[a]!) !== undefined && stateOf(homes[a]!) === stateOf(aways[b]!);
  for (let i = 0; i < half; i++) {
    if (!clash(i)) continue;
    for (let step = 1; step < half; step++) {
      const j = (i + step) % half;
      if (clash(i, j) || clash(j, i)) continue;
      [aways[i], aways[j]] = [aways[j]!, aways[i]!];
      break;
    }
  }
  return homes.map((home, i) => ({ round, home, away: aways[i]!, hg: null, ag: null }));
}
