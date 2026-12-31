import { CLUBS } from "./data/leagues";
import { leagueOfClub, playsThisSeason } from "./club-league";
import { keepsGoalkeeper, squadWithout } from "./career-departure";
import { valueFor } from "./economy";
import { boardObjective } from "./career-objective";
import { closeSpell } from "./events";
import { makeRng } from "./rng";
import { leagueClubIds } from "./league-clubs";
import { withDevelopmentBase } from "./attributes";
import {
  financialChange,
  finiteAmount,
  safeMoney,
  validFinancialState,
  financeLedgerFor,
} from "./financial-inputs";
import { generateFixtures } from "./season";
import { buildSquad } from "./squad";
import type { CareerState, JobOffer, TransferOffer } from "./types";
import { pickLineup, withCustomPlayers, withRealPlayers, defaultV3 } from "./career";

type OfferTiming = Pick<TransferOffer | JobOffer, "season" | "round" | "expiresRound">;

const validRound = (value: number) => Number.isSafeInteger(value) && value >= 1;

/** A oferta vale somente na temporada e janela em que foi emitida; o fim é inclusivo. */
export function isOfferInCurrentWindow(
  state: Pick<CareerState, "season" | "round">,
  offer: OfferTiming,
): boolean {
  return (
    validRound(state.season) &&
    validRound(state.round) &&
    validRound(offer.season) &&
    validRound(offer.round) &&
    validRound(offer.expiresRound) &&
    offer.season === state.season &&
    offer.round <= state.round &&
    offer.round <= offer.expiresRound &&
    state.round <= offer.expiresRound
  );
}

function isOfferExpired(state: CareerState, offer: OfferTiming): boolean {
  return (
    offer.season < state.season ||
    (offer.season === state.season && offer.expiresRound < state.round)
  );
}

export function isTransferOfferEligible(state: CareerState, offer: TransferOffer): boolean {
  if (
    !isOfferInCurrentWindow(state, offer) ||
    !finiteAmount(offer.amount) ||
    !CLUBS[offer.clubId] ||
    offer.clubId === state.clubId
  )
    return false;

  const player = state.players[offer.playerId];
  return (
    !!player &&
    player.clubId === state.clubId &&
    !player.loan &&
    keepsGoalkeeper(state, player.id) &&
    Object.values(state.players).filter((p) => p.clubId === state.clubId).length > 16
  );
}

export function isJobOfferEligible(state: CareerState, job: JobOffer): boolean {
  return (
    isOfferInCurrentWindow(state, job) &&
    finiteAmount(job.budget) &&
    !!CLUBS[job.clubId] &&
    job.clubId !== state.clubId &&
    playsThisSeason(state, job.clubId)
  );
}

/** Aceita uma proposta por um dos seus jogadores. */
export function acceptOffer(state: CareerState, offerId: string): CareerState {
  if (state.sacked || !validFinancialState(state)) return state;
  const offer = (state.offers ?? []).find((o) => o.id === offerId);
  if (!offer || !isTransferOfferEligible(state, offer)) return state;
  const player = state.players[offer.playerId]!;
  const finances = financialChange(state, offer.amount, 0);
  if (!finances) return state;
  const club = CLUBS[offer.clubId];

  return {
    ...state,
    ...squadWithout(state, offer.playerId),
    finances,
    financeLedger: [
      {
        id: `sale-${state.clubId}-${state.season}-${state.round}-${offer.playerId}`,
        season: state.season,
        round: state.round,
        kind: "mercado" as const,
        label: `Venda de ${player.name} ao ${club?.name ?? "exterior"}`,
        income: safeMoney(offer.amount),
        expense: 0,
      },
      ...financeLedgerFor(state),
    ].slice(0, 96),
    fanApproval: Math.max(5, (state.fanApproval ?? 60) - (player.ovr >= 80 ? 6 : 2)),
    news: [
      {
        id: `sold-${offer.id}`,
        season: state.season,
        round: state.round,
        kind: "mercado" as const,
        title: `${player.name} vendido ao ${club?.name ?? "exterior"}`,
        body: `Transferência fechada por €${offer.amount.toFixed(1)}M.`,
      },
      ...state.news,
    ].slice(0, 60),
  };
}

export function rejectOffer(state: CareerState, offerId: string): CareerState {
  const offer = (state.offers ?? []).find((o) => o.id === offerId);
  if (state.sacked || !offer) return state;
  if (!isOfferInCurrentWindow(state, offer)) {
    return isOfferExpired(state, offer)
      ? { ...state, offers: (state.offers ?? []).filter((o) => o.id !== offerId) }
      : state;
  }
  const rejected = new Set(state.rejectedOffers ?? []);
  // recusar a saída magoa: o jogador entra na lista de insatisfeitos
  if (!rejected.has(offer.playerId)) {
    const p = state.players[offer.playerId];
    if (p && p.ovr >= 74) {
      rejected.add(offer.playerId);
      return {
        ...state,
        offers: (state.offers ?? []).filter((o) => o.id !== offerId),
        rejectedOffers: [...rejected],
        players: {
          ...state.players,
          [offer.playerId]: { ...p, morale: Math.max(10, p.morale - 6) },
        },
      };
    }
  }
  return { ...state, offers: (state.offers ?? []).filter((o) => o.id !== offerId) };
}

/** Assume um novo clube (após demissão, pedido de demissão ou convite). */
export function takeJob(state: CareerState, jobId: string): CareerState {
  const job = (state.jobOffers ?? []).find((j) => j.id === jobId);
  if (!job || !isJobOfferEligible(state, job)) return state;
  const club = CLUBS[job.clubId]!;
  const leagueId = leagueOfClub(state, job.clubId)!;
  const squad = withCustomPlayers(
    job.clubId,
    withRealPlayers(job.clubId, buildSquad(job.clubId)),
  ).map((p) => {
    const frozen = withDevelopmentBase(p, state.developmentRulesVersion === 2 ? 2 : 1);
    if (state.economyRulesVersion !== 2) return frozen;
    // The same price a new career gives this squad.
    return {
      ...frozen,
      value: valueFor(p.ovr, p.age, {
        economyRulesVersion: 2,
        potential: p.potential,
        contractYears: p.contractYears,
      }),
    };
  });
  const { lineup, bench } = pickLineup(squad, state.tactics.formation);
  const history = state.sacked ? (state.managerHistory ?? []) : closeSpell(state, "Saiu do clube");

  const next: CareerState = {
    ...state,
    leagueId,
    clubId: job.clubId,
    round: 1,
    fixtures: generateFixtures(
      leagueId,
      `${job.clubId}-${state.managerName}-s${state.season}`,
      leagueClubIds(state, leagueId),
    ),
    players: Object.fromEntries(squad.map((p) => [p.id, p])),
    lineup,
    bench,
    results: [],
    cups: [],
    finances: { budget: job.budget, spent: 0, income: 0 },
    financeSettledThrough: undefined,
    attrDeltas: {},
    ...(state.developmentRulesVersion === 2
      ? {
          developmentSeasonStart: {
            season: state.season,
            ratings: Object.fromEntries(squad.map((p) => [p.id, p.ovr])),
          },
        }
      : {}),
    approval: 60,
    objective: job.objective,
    ...defaultV3(club),
    // Stadium works and training reports belong to the club he left.
    stadiumUpgrades: 0,
    trainingReports: [],
    fanApproval: 58,
    pressure: 20,
    offers: [],
    jobOffers: [],
    sacked: false,
    // The new club starts at round 1 of the same season: its week, its dressing room
    // and its friendlies are not the old club's.
    drillsByRound: {},
    trainingUpgradeRound: undefined,
    friendlies: [],
    promises: [],
    brokenPromises: [],
    rejectedOffers: [],
    pressRound: undefined,
    streak: 0,

    managerHistory: [
      ...history,
      { clubId: job.clubId, from: state.season, to: null, note: "Contratado" },
    ],
    news: [
      {
        id: `hire-${job.id}`,
        season: state.season,
        round: state.round,
        kind: "sistema" as const,
        title: `Novo desafio: ${club.name}`,
        body: `Você assinou com o ${club.name}. Objetivo: ${job.objective}º lugar ou melhor.`,
      },
      ...state.news,
    ].slice(0, 60),
  };
  // So does the sponsor deal: defaultV3 above already gave the new club its income.
  delete next.sponsorContract;
  // And the state championship to go back to, which was of the old club.
  delete next.regionalLeagueId;
  return next;
}

/** Pede demissão: fica sem clube e recebe convites. */
export function resign(state: CareerState): CareerState {
  if (state.sacked) return state;
  const rnd = makeRng(`resign-${state.clubId}-${state.season}-${state.round}`);
  const offers = (state.jobOffers ?? []).filter((job) => isJobOfferEligible(state, job));
  const jobOffers = offers.length
    ? offers
    : (() => {
        let clubId = pickRandomClubId(rnd, state.clubId);
        for (let tries = 0; tries < 50 && !playsThisSeason(state, clubId); tries++)
          clubId = pickRandomClubId(rnd, state.clubId);
        const leagueId = leagueOfClub(state, clubId) ?? state.leagueId;
        return [
          {
            id: `job-open-${state.season}-${state.round}`,
            clubId,
            leagueId,
            season: state.season,
            round: state.round,
            expiresRound: state.round + 99,
            budget: 20,
            objective: boardObjective(10, leagueClubIds(state, leagueId).length),
          },
        ];
      })();
  return {
    ...state,
    sacked: true,
    offers: [],
    jobOffers,
    managerHistory: closeSpell(state, "Pediu demissão"),
    news: [
      {
        id: `resign-${state.season}-${state.round}`,
        season: state.season,
        round: state.round,
        kind: "sistema" as const,
        title: "Você pediu demissão",
        body: "Hora de buscar um novo projeto na sala da diretoria.",
      },
      ...state.news,
    ].slice(0, 60),
  };
}

export function pickRandomClubId(rnd: () => number, exclude: string): string {
  const ids = Object.keys(CLUBS).filter((id) => id !== exclude);
  return ids[Math.floor(rnd() * ids.length)] ?? exclude;
}
