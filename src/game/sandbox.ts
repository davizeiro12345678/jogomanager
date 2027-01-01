import { isWomensLeague } from "@/lib/league-options";
import { developedPlayer, withDevelopmentBase } from "./attributes";
import { keepsGoalkeeper, squadWithout } from "./career-departure";
import { takeJob } from "./career-jobs";
import { pickLineup } from "./career-lineup";
import { objectiveForStrength } from "./career-objective";
import { leagueOfClub } from "./club-league";
import { CLUBS, getLeague, LEAGUES } from "./data/leagues";
import { leagueClubIds } from "./league-clubs";
import { REGIONAL_LINKS } from "./pyramid";
import { generateFixtures } from "./season";
import { signPlayer, type MarketEntry } from "./transfers";
import type { CareerState, OperatingPlan, Player, SandboxState, Staff } from "./types";

/*
 * What the person may change in free play. Every function gives the same object
 * back when there is nothing to do, and always for a career without the free-play
 * mark: a wrong call cannot change a normal career. Values out of range are brought
 * into it, with the limits that `career-repair.ts` keeps when the save is opened.
 */

const bounded = (value: number, min: number, max: number, fallback: number) =>
  Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
const whole = (value: number, min: number, max: number, fallback: number) =>
  Math.round(bounded(value, min, max, fallback));

export const MONEY_MAX = 10_000;
export const CAPACITY = { min: 1_000, max: 200_000 } as const;
export const SQUAD = { min: 16, max: 60 } as const;
export const STRENGTH = { min: 35, max: 99 } as const;

export function setMoney(state: CareerState, millions: number): CareerState {
  if (!state.sandbox) return state;
  const budget = Math.round(bounded(millions, 0, MONEY_MAX, state.finances.budget) * 10) / 10;
  if (budget === state.finances.budget) return state;
  return { ...state, finances: { ...state.finances, budget } };
}

export interface Facilities {
  capacity: number;
  stadiumUpgrades: number;
  staff: Staff;
  operatingPlan: OperatingPlan;
}

export function setFacilities(state: CareerState, change: Partial<Facilities>): CareerState {
  if (!state.sandbox) return state;
  const next = { ...state };
  if (change.capacity !== undefined)
    next.capacity = whole(change.capacity, CAPACITY.min, CAPACITY.max, state.capacity);
  if (change.stadiumUpgrades !== undefined)
    next.stadiumUpgrades = whole(change.stadiumUpgrades, 0, 5, state.stadiumUpgrades ?? 0);
  if (change.staff) {
    const level = (role: keyof Staff) => whole(change.staff![role], 0, 5, state.staff[role]);
    next.staff = {
      assistente: level("assistente"),
      preparador: level("preparador"),
      medico: level("medico"),
      olheiro: level("olheiro"),
    };
  }
  if (change.operatingPlan) {
    const level = (area: keyof OperatingPlan) =>
      whole(change.operatingPlan![area], 0, 3, 1) as OperatingPlan[keyof OperatingPlan];
    next.operatingPlan = {
      academy: level("academy"),
      medical: level("medical"),
      scouting: level("scouting"),
      commercial: level("commercial"),
    };
  }
  return next;
}

const withRules = (state: CareerState, change: Partial<SandboxState>): CareerState => ({
  ...state,
  sandbox: { ...state.sandbox!, ...change },
});

export function setRival(state: CareerState, rival: SandboxState["rival"]): CareerState {
  if (!state.sandbox || state.sandbox.rival === rival) return state;
  return withRules(state, { rival });
}

/** Turning it off also eases the pressure: at 100 the next match would end the job. */
export function setSafe(state: CareerState, safe: boolean): CareerState {
  if (!state.sandbox || state.sandbox.safe === safe) return state;
  const next = withRules(state, { safe });
  return safe ? next : { ...next, pressure: Math.min(next.pressure, 60) };
}

/** `null` gives the club its catalogue strength back. */
export function setClubStrength(
  state: CareerState,
  clubId: string,
  value: number | null,
): CareerState {
  const club = CLUBS[clubId];
  // The person's own club is as strong as its squad.
  if (!state.sandbox || !club || clubId === state.clubId) return state;
  const strength = { ...state.sandbox.strength };
  const wanted =
    value === null ? club.strength : whole(value, STRENGTH.min, STRENGTH.max, club.strength);
  if (wanted === (strength[clubId] ?? club.strength)) return state;
  if (wanted === club.strength) delete strength[clubId];
  else strength[clubId] = wanted;
  return withStrength(state, strength);
}

function withStrength(state: CareerState, strength: Record<string, number>): CareerState {
  const { strength: _, ...rules } = state.sandbox!;
  return { ...state, sandbox: Object.keys(strength).length ? { ...rules, strength } : rules };
}

const RATINGS = ["pace", "shooting", "passing", "defending", "physical"] as const;
export type PlayerEdit = Partial<
  Pick<
    Player,
    | "ovr"
    | (typeof RATINGS)[number]
    | "potential"
    | "age"
    | "morale"
    | "condition"
    | "injuryWeeks"
    | "contractYears"
  >
>;

/**
 * A player's growth is counted from a saved base, so the ratings only change when the
 * base is made again: otherwise the old ones come back as soon as the save is opened.
 */
export function editPlayer(state: CareerState, id: string, edit: PlayerEdit): CareerState {
  const player = state.players[id];
  if (!state.sandbox || !player || player.clubId !== state.clubId) return state;
  const read = (key: keyof PlayerEdit, min: number, max: number) =>
    edit[key] === undefined ? player[key] : whole(edit[key]!, min, max, player[key] ?? min);
  const next: Player = {
    ...player,
    age: read("age", 15, 45)!,
    morale: read("morale", 0, 100)!,
    condition: read("condition", 0, 100)!,
    injuryWeeks: read("injuryWeeks", 0, 52)!,
  };
  if (edit.contractYears !== undefined) next.contractYears = read("contractYears", 1, 10)!;

  const ovr = read("ovr", 20, 99)!;
  const moved = ovr - player.ovr;
  const rated = moved !== 0 || RATINGS.some((key) => edit[key] !== undefined);
  if (!rated) {
    if (edit.potential !== undefined) next.potential = Math.max(ovr, read("potential", 20, 99)!);
    return { ...state, players: { ...state.players, [id]: next } };
  }
  next.ovr = ovr;
  next.potential = Math.max(ovr, read("potential", 20, 99) ?? ovr);
  // The five ratings follow the overall, but for those the person wrote.
  for (const key of RATINGS)
    next[key] =
      edit[key] === undefined ? whole(player[key] + moved, 20, 99, ovr) : read(key, 20, 99)!;
  delete next.developmentBase;
  delete next.detailedAttributes;
  delete next.developmentDelta;
  const attrDeltas = { ...state.attrDeltas };
  delete attrDeltas[id];
  const based = withDevelopmentBase(next, state.developmentRulesVersion === 2 ? 2 : 1);
  const changed: CareerState = {
    ...state,
    attrDeltas,
    players: { ...state.players, [id]: based },
    // The year's growth is measured from here too.
    ...(state.developmentSeasonStart
      ? {
          developmentSeasonStart: {
            ...state.developmentSeasonStart,
            ratings: { ...state.developmentSeasonStart.ratings, [id]: ovr },
          },
        }
      : {}),
  };
  return {
    ...changed,
    players: { ...changed.players, [id]: developedPlayer(based, changed) },
  };
}

const ownSquad = (state: CareerState) =>
  Object.values(state.players).filter((player) => player.clubId === state.clubId);

/** The id in this squad of somebody brought from another club. */
export const broughtId = (id: string) => `free-${id}`;

/** Any player for nothing: neither fee, bonus nor cash reserve. */
export function bringPlayer(state: CareerState, player: Player, fromLeague: string): CareerState {
  if (!state.sandbox || ownSquad(state).length >= SQUAD.max) return state;
  const { id, name, pos, age, ovr, pace, shooting, passing, defending, physical, wage } = player;
  const entry: MarketEntry = {
    ...{ name, pos, age, ovr, pace, shooting, passing, defending, physical, wage },
    key: id,
    price: 0,
    fromLeague,
  };
  const rich = { ...state, finances: { budget: MONEY_MAX * 10, spent: 0, income: 0 } };
  const signed = signPlayer(rich, entry);
  if (signed === rich) return state;
  const next = { ...signed, finances: state.finances };
  if (state.financeLedger) next.financeLedger = state.financeLedger;
  else delete next.financeLedger;
  return next;
}

export function canDrop(state: CareerState, id: string): boolean {
  const player = state.players[id];
  return (
    !!state.sandbox &&
    !!player &&
    player.clubId === state.clubId &&
    !player.loan &&
    ownSquad(state).length > SQUAD.min &&
    keepsGoalkeeper(state, id)
  );
}

/** Lets a player go with no severance. The eleven stays complete. */
export function dropPlayer(state: CareerState, id: string): CareerState {
  if (!canDrop(state, id)) return state;
  const next: CareerState = { ...state, ...squadWithout(state, id) };
  if (next.lineup.length === 11) return next;
  // Nobody fit was left on the bench: choose the whole eleven again.
  return { ...next, ...pickLineup(ownSquad(next), next.tactics.formation, next) };
}

/** The season has not started: nothing was played and no cup was drawn. */
export function isSeasonFresh(state: CareerState): boolean {
  return (
    state.round === 1 &&
    state.results.length === 0 &&
    state.fixtures.every((match) => match.homeGoals === null)
  );
}

const isStateLeague = (leagueId: string) => Object.hasOwn(REGIONAL_LINKS, leagueId);

/**
 * The clubs of each league, by the place they can give up. A club of a state league that also
 * has a division is listed in the division only: that is the place it plays the season in.
 */
export function clubsByPlace(state: CareerState): (leagueId: string) => string[] {
  const inDivision = new Set(
    LEAGUES.flatMap((league) => (isStateLeague(league.id) ? [] : leagueClubIds(state, league.id))),
  );
  return (leagueId) =>
    leagueClubIds(state, leagueId).filter((id) => !isStateLeague(leagueId) || !inDivision.has(id));
}

/** The league a club changes places in: its division, or the state league when it has none. */
function placeOfClub(state: CareerState, clubId: string): string | undefined {
  const known = leagueOfClub(state, clubId);
  if (!known || !isStateLeague(known)) return known;
  return (
    LEAGUES.find(
      (league) => !isStateLeague(league.id) && leagueClubIds(state, league.id).includes(clubId),
    )?.id ?? known
  );
}

/** Why two clubs cannot change places; null when they can. */
export function swapRefusal(
  state: CareerState,
  a: string,
  b: string,
): "unknown" | "same-league" | "country" | null {
  const [from, to] = [placeOfClub(state, a), placeOfClub(state, b)];
  if (!state.sandbox || !from || !to || a === b) return "unknown";
  // A league that is not in this game is read as the first one.
  const [left, right] = [getLeague(from), getLeague(to)];
  if (left.id !== from || right.id !== to) return "unknown";
  if (from === to) return "same-league";
  if (left.country !== right.country || isWomensLeague(left) !== isWomensLeague(right))
    return "country";
  if (!leagueClubIds(state, from).includes(a) || !leagueClubIds(state, to).includes(b))
    return "unknown";
  // One division and one state league at most: nobody plays the same competition twice.
  const twice = (club: string, leaves: string, enters: string) =>
    LEAGUES.some(
      (league) =>
        league.id !== leaves &&
        league.country === left.country &&
        isStateLeague(league.id) === isStateLeague(enters) &&
        leagueClubIds(state, league.id).includes(club),
    );
  return twice(a, from, to) || twice(b, to, from) ? "same-league" : null;
}

function swapNow(state: CareerState, a: string, b: string): CareerState {
  if (swapRefusal(state, a, b)) return state;
  const from = placeOfClub(state, a)!;
  const to = placeOfClub(state, b)!;
  const place = (league: string, leaves: string, enters: string) =>
    leagueClubIds(state, league).map((id) => (id === leaves ? enters : id));
  const leagueClubs = {
    ...state.leagueClubs,
    [from]: place(from, a, b),
    [to]: place(to, b, a),
  };
  const next: CareerState = { ...state, leagueClubs };
  // In a state championship the career stays there: only the division changed.
  if (state.clubId === a && state.leagueId === from) next.leagueId = to;
  if (state.clubId === b && state.leagueId === to) next.leagueId = from;
  if (![from, to].includes(state.leagueId) && next.leagueId === state.leagueId) return next;
  const ids = leagueClubs[next.leagueId]!;
  next.fixtures = generateFixtures(
    next.leagueId,
    `${state.clubId}-${state.managerName}-s${state.season}`,
    ids,
  );
  if (next.leagueId !== state.leagueId)
    next.objective = objectiveForStrength(CLUBS[state.clubId]?.strength ?? 70, ids.length);
  return next;
}

/**
 * Two clubs change places, so every league keeps its number of clubs. It happens at
 * once before the season starts; later it waits for the next one.
 */
export function swapClubs(state: CareerState, a: string, b: string): CareerState {
  if (swapRefusal(state, a, b)) return state;
  if (isSeasonFresh(state)) return swapNow(state, a, b);
  const touched = (state.sandbox!.swaps ?? []).some((pair) => pair.includes(a) || pair.includes(b));
  if (touched) return state;
  return withRules(state, { swaps: [...(state.sandbox!.swaps ?? []), [a, b]] });
}

export function cancelSwap(state: CareerState, a: string, b: string): CareerState {
  const swaps = state.sandbox?.swaps?.filter((pair) => pair[0] !== a || pair[1] !== b);
  if (!swaps || swaps.length === state.sandbox!.swaps!.length) return state;
  return withoutEmptySwaps(state, swaps);
}

function withoutEmptySwaps(state: CareerState, swaps: [string, string][]): CareerState {
  const { swaps: _, ...rules } = state.sandbox!;
  return { ...state, sandbox: swaps.length ? { ...rules, swaps } : rules };
}

/**
 * Makes the changes of league that waited for this season. Promotion may have put the
 * two clubs together meanwhile, or an update taken one away: those are forgotten.
 */
export function applyPendingSwaps(state: CareerState): CareerState {
  const swaps = state.sandbox?.swaps;
  if (!swaps?.length || !isSeasonFresh(state)) return state;
  return withoutEmptySwaps(
    swaps.reduce((next, [a, b]) => swapNow(next, a, b), state),
    [],
  );
}

/** Takes over any club, from round 1 of this season, as if its board had invited. */
export function takeAnyClub(state: CareerState, clubId: string): CareerState {
  const club = CLUBS[clubId];
  const leagueId = club && leagueOfClub(state, clubId);
  if (!state.sandbox || !leagueId || clubId === state.clubId) return state;
  const id = `free-play-${clubId}-${state.season}-${state.round}`;
  const invited: CareerState = {
    ...state,
    jobOffers: [
      {
        id,
        clubId,
        leagueId,
        season: state.season,
        round: state.round,
        expiresRound: state.round,
        budget: Math.round(club.strength * 1.1 * 10) / 10,
        objective: objectiveForStrength(club.strength, leagueClubIds(state, leagueId).length),
      },
    ],
  };
  const next = takeJob(invited, id);
  if (next === invited) return state;
  const hired = { ...next };
  // The play-offs and the state league under way were the other club's.
  delete hired.postSeason;
  delete hired.regionalLeagueId;
  if (hired.sandbox?.strength?.[clubId] === undefined) return hired;
  const { [clubId]: _, ...strength } = hired.sandbox.strength;
  return withStrength(hired, strength);
}
