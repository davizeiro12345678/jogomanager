import { CLUBS, getLeague } from "./data/leagues";
import { boardObjective } from "./career-objective";
import { seasonPrize } from "./economy";
import { updatedSeasonComposition } from "./catalog-season";
import { makeRng } from "./rng";
import { applyRegens } from "./regen";
import { checkSeasonIntegrity } from "./season-integrity";
import { applyPyramid, compositionOutdated, REGIONAL_LINKS } from "./pyramid";
import { leagueClubIds } from "./league-clubs";
import {
  applyRegionalEntries,
  resolveQualifications,
  regionalFinals,
  seasonTables,
  seasonCompetitionRecord,
  topLeague,
} from "./competition-season";
import { serieCGroups, singleRound } from "./brazil-states";
import { formatFor, livePostSeason } from "./competition-format";
import { calendarYear } from "./competition-regulations";
import { developedPlayer, evolveSeason, evolveSeasonV2, withDevelopmentBase } from "./attributes";
import { applyFinanceEvent } from "./career-finances";
import { computeTable, generateFixtures } from "./season";
import type { CareerState, NewsItem } from "./types";
import { pickLineup } from "./career";
import { processCups } from "./career-cups";

export function endSeason(state: CareerState): CareerState {
  // As copas precisam ter campeão mesmo depois da eliminação do treinador ou em ligas curtas.
  for (let step = 0; step < 16 && (state.cups ?? []).some((c) => !c.winner); step++)
    state = processCups(state, state.round, true);
  const club = CLUBS[state.clubId]!;
  const table = computeTable(state);
  // The groups the knock-out was drawn from, so the screen and the close tell one story.
  const tables = { ...seasonTables(state, table), ...livePostSeason(state)?.groups };
  const regional = regionalFinals(state, tables);
  const closingCups = [...(state.cups ?? []), ...regional.cups];
  // acesso e rebaixamento entre as divisões do país
  const pyramidLeague = REGIONAL_LINKS[state.leagueId]
    ? topLeague(getLeague(state.leagueId).country)!.id
    : state.leagueId;
  const movement = applyPyramid(
    { ...state, leagueId: pyramidLeague },
    tables[pyramidLeague] ?? table,
    state.pyramidSlots,
    tables,
  );
  const move =
    movement && pyramidLeague !== state.leagueId && !movement.moved
      ? { ...movement, leagueId: state.leagueId }
      : movement;
  const format = formatFor(state.leagueId);
  const knockout = format && move?.knockouts[format.id];
  const position = table.findIndex((r) => r.clubId === state.clubId) + 1;
  const row = table[position - 1]!;
  const championId =
    knockout?.champion ??
    // Série C ends in a final too, except in the years the divisions change size.
    (state.leagueId === "bra3" ? move?.knockouts["bra-serie-c"]?.champion : undefined) ??
    regional.cups.find((c) => c.competitionId === `regional:${state.leagueId}`)?.winner ??
    table[0]!.clubId;
  const championName = CLUBS[championId]?.name ?? championId;
  const league = getLeague(state.leagueId);
  /** The groups of Série D have a leader; the champion is of the whole competition. */
  const competition = (knockout && format?.name) || league.name;

  const prize = seasonPrize(position, club.strength);
  // Old saves can hold a target that even the last club reaches.
  const metObjective = position <= boardObjective(state.objective, table.length);
  const approval = Math.max(
    5,
    Math.min(100, state.approval + (metObjective ? 18 : -14) + (position === 1 ? 10 : 0)),
  );

  const news: NewsItem[] = [
    {
      id: `season-end-${state.season}`,
      season: state.season,
      round: state.round,
      kind: "premio",
      title: `Fim da temporada ${state.season}: ${position}º lugar`,
      body: `${championName} conquistou a ${competition}. Premiação de €${prize}M. ${metObjective ? "A diretoria aprova o trabalho!" : "A diretoria esperava mais..."}`,
    },
  ];
  if (championId === state.clubId) {
    news.push({
      id: `champion-${state.season}`,
      season: state.season,
      round: state.round,
      kind: "premio",
      title: `🏆 ${club.name} é CAMPEÃO!`,
      body: `Temporada histórica! O título da ${competition} veio na temporada ${state.season}.`,
    });
  }

  // envelhecimento e reset de estatísticas
  const rnd = makeRng(`age-${state.clubId}-${state.season}`);
  const aged = Object.fromEntries(
    Object.entries(state.players).map(([id, p]) => [
      id,
      {
        ...p,
        age: p.age + 1,
        goals: 0,
        assists: 0,
        yellows: 0,
        suspended: false,
        condition: 88 + Math.floor(rnd() * 10),
        morale: Math.max(45, Math.min(90, p.morale)),
      },
    ]),
  );

  // fim dos empréstimos: o jogador volta ao dono e pode reaparecer no mercado
  const returned = Object.entries(aged).filter(
    ([, p]) => p.loan && p.loan.untilSeason <= state.season,
  );
  for (const [id, p] of returned) {
    delete aged[id];
    news.push({
      id: `loan-end-${id}-${state.season}`,
      season: state.season,
      round: state.round,
      kind: "mercado",
      title: `${p.name} volta ao ${CLUBS[p.loan!.clubId]?.name ?? "clube de origem"}`,
      body: `O empréstimo terminou com a temporada ${state.season}.`,
    });
  }
  const returnedSources = new Set(returned.map(([, p]) => p.sourcePlayerId));

  // aposentadorias e garotos da base; os jogos da temporada só zeram depois da despedida
  const regen = applyRegens(aged, state.clubId, state.season, state.round);
  const roster = new Map(
    Object.entries(regen.players).map(([id, p]) => [
      id,
      withDevelopmentBase({ ...p, apps: 0 }, state.developmentRulesVersion === 2 ? 2 : 1),
    ]),
  );
  news.push(...regen.news);

  const squad = Array.from(roster.values());

  // Evolução dos 46 atributos: fica guardada na carreira e vale para sempre.
  const attrDeltas =
    state.developmentRulesVersion === 2
      ? evolveSeasonV2(squad, state)
      : evolveSeason(squad, state.season, state.attrDeltas ?? {});
  for (const p of squad) roster.set(p.id, developedPlayer(p, { ...state, attrDeltas }));
  const players = Object.fromEntries(roster);
  const { lineup, bench } = pickLineup(Object.values(players), state.tactics.formation, {
    ...state,
    attrDeltas,
  });

  // vagas e composição da próxima temporada
  const nationalComposition = { ...(state.leagueClubs ?? {}), ...move?.leagueClubs };
  const qualifications = resolveQualifications(state, tables, closingCups, nationalComposition);
  const admission =
    getLeague(state.leagueId).country === "Brasil"
      ? applyRegionalEntries(
          { ...state, leagueId: move?.leagueId ?? state.leagueId },
          nationalComposition,
          qualifications,
          tables,
          move?.knockouts["bra-serie-d"],
        )
      : null;
  const competitionRecord = seasonCompetitionRecord(
    state,
    tables,
    closingCups,
    move,
    regional.playoffs,
  );

  // Checagem de integridade da temporada que terminou. Não bloqueia a carreira:
  // registra no noticiário para que qualquer inconsistência fique visível.
  const matches = state.fixtures.filter((f) => !f.stage);
  const size = table.length;
  // Home and away, once against everyone, or home and away inside two groups.
  const games = [2 * (size - 1), size - 1, size - 2].find((n) => matches.length * 2 === n * size);
  const issues = checkSeasonIntegrity({
    clubIds: leagueClubIds(state),
    fixtures: matches,
    table,
    ...(singleRound(state.leagueId, size) || serieCGroups(state.leagueId, leagueClubIds(state))
      ? { expectedGamesPerClub: games ?? 2 * (size - 1) }
      : {}),
  });
  if (issues.length) {
    console.warn("[season-integrity]", state.season, issues);
    news.push({
      id: `integrity-${state.season}`,
      season: state.season,
      round: state.round,
      kind: "sistema",
      title: "Relatório de integridade da temporada",
      body: `Foram encontradas ${issues.length} inconsistência(s) e a temporada foi fechada com a tabela oficial. Ex.: ${issues[0]}`,
    });
  }
  const nextLeagueId = admission?.leagueId ?? move?.leagueId ?? state.leagueId;
  const earnedComposition =
    admission?.leagueClubs ?? (move ? nationalComposition : state.leagueClubs);
  const nextLeagueClubs = updatedSeasonComposition(
    compositionOutdated(earnedComposition, nextLeagueId, calendarYear(state) + 1)
      ? { ...state, catalogCalendarPending: true }
      : state,
    earnedComposition,
    nextLeagueId,
    [...(move?.promoted ?? []), ...(move?.relegated ?? [])],
  );
  for (const entry of qualifications.filter((e) => e.clubId === state.clubId))
    news.push({
      id: `qualification-${state.season}-${entry.competitionId}`,
      season: state.season,
      round: state.round,
      kind: "sistema",
      title: `Vaga conquistada: ${entry.name}`,
      body: `${entry.reason}. Inscrição na próxima temporada (${entry.phase === "preliminar" ? "fase preliminar" : "fase principal"}).`,
    });
  if (move) {
    for (const change of move.movements) {
      const upper = getLeague(change.to).name;
      const lower = getLeague(change.from).name;
      news.push({
        id: `pyramid-${state.season}-${change.from}-${change.to}`,
        season: state.season,
        round: state.round,
        kind: "sistema",
        title: `Subiram / Caíram · ${upper} ↔ ${lower}`,
        // State leagues send clubs up and take none back.
        body: [["Subiram", change.promoted] as const, ["Caíram", change.relegated] as const]
          .filter(([, ids]) => ids.length)
          .map(([word, ids]) => `${word}: ${ids.map((id) => CLUBS[id]?.name ?? id).join(", ")}.`)
          .join(" "),
      });
    }
  }
  if (move?.moved) {
    const up = move.moved === "subiu";
    news.push({
      id: `${move.moved}-${state.season}`,
      season: state.season,
      round: state.round,
      kind: "premio",
      title: up ? `⬆️ ${club.name} conquista o acesso!` : `⬇️ ${club.name} é rebaixado`,
      body: up
        ? `Com o ${position}º lugar, o clube sobe para a ${getLeague(move.leagueId).name} na próxima temporada.`
        : `O ${position}º lugar levou o clube para a ${getLeague(move.leagueId).name} na próxima temporada.`,
    });
  }

  const { postSeason: _played, ...closing } = state;
  const financialState = applyFinanceEvent(closing, {
    id: `season-prize-${state.clubId}-${state.season}`,
    season: state.season,
    round: state.round,
    kind: "premio",
    label: `Premiação de fechamento · ${league.name}`,
    income: prize,
    expense: 0,
  });

  return {
    ...financialState,
    season: state.season + 1,
    calendarYear: calendarYear(state) + 1,
    competitionHistory: [...(state.competitionHistory ?? []), competitionRecord].slice(-4),
    qualifications,
    ...(regional.cups.some((c) => c.competitionId === `regional:${state.leagueId}`)
      ? { regionalLeagueId: state.leagueId }
      : {}),
    round: 1,
    records: {
      ...(state.records ?? {}),
      promotions: (state.records?.promotions ?? 0) + (move?.moved === "subiu" ? 1 : 0),
      relegations: (state.records?.relegations ?? 0) + (move?.moved === "desceu" ? 1 : 0),
    },
    leagueId: nextLeagueId,
    catalogCalendarPending: false,
    ...(nextLeagueClubs ? { leagueClubs: nextLeagueClubs } : {}),
    fixtures: generateFixtures(
      nextLeagueId,
      `${state.clubId}-${state.managerName}-s${state.season + 1}`,
      nextLeagueClubs?.[nextLeagueId],
    ),
    players,
    attrDeltas,
    ...(state.developmentRulesVersion === 2
      ? {
          developmentSeasonStart: {
            season: state.season + 1,
            ratings: Object.fromEntries(Object.values(players).map((p) => [p.id, p.ovr])),
          },
        }
      : {}),
    lineup,
    bench,
    ...(returned.length
      ? { transferredIn: (state.transferredIn ?? []).filter((id) => !returnedSources.has(id)) }
      : {}),
    objective: boardObjective(
      state.objective,
      (nextLeagueClubs?.[nextLeagueId] ?? getLeague(nextLeagueId).clubs).length,
    ),
    // Offers are for the window that closed. A promise keeps the matches it had left.
    offers: [],
    jobOffers: [],
    promises: (state.promises ?? [])
      .filter((promise) => players[promise.pid])
      .map((promise) => ({
        ...promise,
        untilRound: 1 + Math.max(0, promise.untilRound - state.round),
      })),
    brokenPromises: [],
    rejectedOffers: [],
    pressRound: undefined,
    results: [],
    cups: [],
    finances: {
      budget: financialState.finances.budget,
      spent: 0,
      income: 0,
    },
    approval,
    trophies:
      championId === state.clubId
        ? [...state.trophies, { season: state.season, name: competition }]
        : state.trophies,
    history: [
      ...state.history,
      {
        season: state.season,
        position,
        pts: row.pts,
        w: row.w,
        d: row.d,
        l: row.l,
        championId,
      },
    ],
    news: [...news.reverse(), ...state.news].slice(0, 60),
  };
}
