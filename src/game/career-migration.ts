import { CLUBS, getLeague } from "./data/leagues";
import { migrateSquadRatings } from "./squad-rating-migration";
import { repairCareer } from "./career-repair";
import { withCareerWorld } from "./career-world";
import { developedPlayer, withDevelopmentBase } from "./attributes";
import { isJobOfferEligible } from "./career-jobs";
import { freeAgentOffers } from "./events";
import { makeRng } from "./rng";
import { calendarYear } from "./competition-regulations";
import { leagueCapacity } from "./league-clubs";
import { generateFixtures } from "./season";
import { completeSquad } from "./squad";
import type { CareerState, Player } from "./types";
import { defaultV3, enrichPlayer } from "./career";

/** Migra estados antigos (v1/v2) para o formato atual. */
export function migrateCareer(raw: unknown): CareerState {
  const { state: restored, fixes } = repairCareer(migrateCareerShape(raw));
  const repaired = migrateSquadRatings(restored);
  const catalogState = upgradeCatalog(repaired);
  const state = withCareerWorld({
    ...withOpenDoors(catalogState),
    players: Object.fromEntries(
      Object.entries(catalogState.players).map(([id, p]) => [
        id,
        developedPlayer(
          withDevelopmentBase(p, catalogState.developmentRulesVersion === 2 ? 2 : 1),
          catalogState,
        ),
      ]),
    ),
  });
  if (!fixes.length) return state;
  console.warn("[career-repair]", fixes);
  const id = `repair-${state.season}-${state.round}`;
  if (state.news.some((n) => n.id === id)) return state;
  return {
    ...state,
    news: [
      {
        id,
        season: state.season,
        round: state.round,
        kind: "sistema",
        title: "Save conferido e corrigido",
        body: `Corrigimos automaticamente: ${fixes.join("; ")}.`,
      },
      ...state.news,
    ],
  };
}

/**
 * Two dead ends of older saves. A sacked manager could hold only invitations he could
 * not accept; promises were stored but never settled, so the overdue ones are dropped
 * instead of all breaking in the next round.
 */
function withOpenDoors(state: CareerState): CareerState {
  const promises = (state.promises ?? []).filter((promise) => promise.untilRound > state.round);
  const kept = promises.length === (state.promises ?? []).length ? state : { ...state, promises };
  if (!kept.sacked || (kept.jobOffers ?? []).some((job) => isJobOfferEligible(kept, job)))
    return kept;
  const rnd = makeRng(`open-door-${kept.clubId}-${kept.season}-${kept.round}`);
  return { ...kept, jobOffers: freeAgentOffers(kept, rnd) };
}

export function upgradeCatalog(state: CareerState): CareerState {
  // Revisions 1 and 2 already have the full squad; only the season's clubs are looked at.
  if (state.catalogRevision) return keepSeasonClubs(state);
  const owned = Object.values(state.players).filter((p) => p.clubId === state.clubId);
  const completed = completeSquad(state.clubId, owned).map(
    (p) => state.players[p.id] ?? enrichPlayer(p),
  );
  const players = { ...state.players, ...Object.fromEntries(completed.map((p) => [p.id, p])) };
  // A season already in progress keeps its participants and all recorded scores.
  const participants = [...new Set(state.fixtures.flatMap((f) => [f.home, f.away]))];
  const leagueClubs = { ...state.leagueClubs };
  const pristine =
    state.season === 1 &&
    state.round === 1 &&
    !state.results.length &&
    !state.history.length &&
    state.fixtures.every((f) => f.homeGoals === null && f.awayGoals === null);
  if (pristine) {
    const clubs = getLeague(state.leagueId).clubs.map((c) => c.id);
    if (clubs.includes(state.clubId)) {
      leagueClubs[state.leagueId] = clubs;
      return {
        ...state,
        players,
        leagueClubs,
        catalogRevision: 2,
        fixtures: generateFixtures(state.leagueId, `${state.clubId}-${state.managerName}`, clubs),
      };
    }
  }
  if (participants.length) leagueClubs[state.leagueId] = participants;
  return {
    ...state,
    players,
    leagueClubs,
    catalogRevision: 2,
    ...(participants.length &&
    (participants.length !== getLeague(state.leagueId).clubs.length ||
      participants.some((id) => !getLeague(state.leagueId).clubs.some((c) => c.id === id)))
      ? { catalogCalendarPending: true }
      : {}),
  };
}

/**
 * The clubs of the season in progress are the ones on its calendar. A later correction of
 * the catalogue (a league that gains, loses or changes clubs) waits for the next season;
 * without this the table loses clubs that are playing, even the manager's own.
 */
export function keepSeasonClubs(state: CareerState): CareerState {
  const base = state.catalogRevision === 2 ? state : { ...state, catalogRevision: 2 };
  const fixtures = Array.isArray(state.fixtures) ? state.fixtures : [];
  const playing = new Set(
    fixtures.flatMap((fixture) => (fixture.stage ? [] : [fixture.home, fixture.away])),
  );
  if (!playing.has(state.clubId)) return base;
  const saved = state.leagueClubs?.[state.leagueId];
  if (saved?.length === playing.size && saved.every((id) => playing.has(id))) return base;
  const catalog = getLeague(state.leagueId).clubs.map((club) => club.id);
  // The order of the catalogue decides the next draw, so it is kept while nothing changed.
  const unchanged = catalog.length === playing.size && catalog.every((id) => playing.has(id));
  return {
    ...base,
    leagueClubs: { ...state.leagueClubs, [state.leagueId]: unchanged ? catalog : [...playing] },
    ...(playing.size !== leagueCapacity(state.leagueId, calendarYear(state)) ||
    (state.season === 1 && !unchanged)
      ? { catalogCalendarPending: true }
      : {}),
  };
}

export function migrateCareerShape(raw: unknown): CareerState {
  const s = raw as CareerState & { version?: number };
  if (s && s.version === 3) {
    const ready = {
      ...s,
      achievements: s.achievements ?? [],
      achievementsUnlockedAt: s.achievementsUnlockedAt ?? {},
      attrDeltas: s.attrDeltas ?? {},
    };
    return ready;
  }
  const club = CLUBS[s.clubId];
  const players: Record<string, Player> = {};
  for (const [id, p] of Object.entries(s.players ?? {})) {
    players[id] = enrichPlayer(p as Player);
  }
  const base = defaultV3(club);
  return {
    ...s,
    version: 3,
    season: s.season ?? 1,
    training: s.training ?? "equilibrado",
    finances: s.finances ?? {
      budget: Math.round((club?.strength ?? 70) * 0.9 * 10) / 10,
      spent: 0,
      income: 0,
    },
    approval: s.approval ?? 62,
    objective:
      s.objective ?? Math.max(1, Math.min(15, Math.round((96 - (club?.strength ?? 70)) / 4))),
    news: s.news ?? [],
    trophies: s.trophies ?? [],
    history: s.history ?? [],
    players,
    fanApproval: s.fanApproval ?? base.fanApproval,
    pressure: s.pressure ?? base.pressure,
    staff: s.staff ?? base.staff,
    sponsor: s.sponsor ?? base.sponsor,
    ticketPrice: s.ticketPrice ?? base.ticketPrice,
    capacity: s.capacity ?? base.capacity,
    streak: s.streak ?? 0,
    offers: s.offers ?? [],
    jobOffers: s.jobOffers ?? [],
    scoutReports: s.scoutReports ?? [],
    sacked: s.sacked ?? false,
    managerHistory: s.managerHistory ?? [
      { clubId: s.clubId, from: s.season ?? 1, to: null, note: "Contratado" },
    ],
    achievements: s.achievements ?? [],
    achievementsUnlockedAt: s.achievementsUnlockedAt ?? {},
  };
}
