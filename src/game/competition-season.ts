import { nullPrototypeRecord } from "./save-record";
import { CLUBS, LEAGUES, getLeague } from "./data/leagues";
import { SERIE_D_IDS } from "./data/serie-d";
import {
  calendarYear,
  CONTINENTAL_NAMES,
  countryRegulation,
  SECONDARY_NAMES,
  type Confederation,
} from "./competition-regulations";
import { leagueClubIds } from "./league-clubs";
import { REGIONAL_LINKS, type PyramidMove } from "./pyramid";
import { simulateDivisionTable } from "./standings";
import { drawSerieDGroups, SERIE_D_ENTRY } from "./competition-brazil";
import { stateOf } from "./brazil-states";
import { campaignOrder, type PostSeasonResult } from "./competition-format";
import { competitionPlayoff } from "./competition-match";
import type {
  CareerState,
  CompetitionQualification,
  CompetitionSeasonRecord,
  CupState,
  TableRow,
} from "./types";

export const primaryCompetitionId = (confederation: Confederation) =>
  `continental:${confederation}`;
export const secondaryCompetitionId = (confederation: Confederation) =>
  `secondary:${confederation}`;
export const nationalCompetitionId = (country: string) => `national:${country}`;
type League = (typeof LEAGUES)[number];
let catalogIndex:
  | {
      size: number;
      last: League | undefined;
      countries: Map<string, string>;
      topLeagues: Map<string, League>;
    }
  | undefined;
/** A competition the user created lists clubs of other leagues: it never decides for them. */
const userMade = (league: League) => league.id.startsWith("custom-");
function competitionCatalog() {
  const size = LEAGUES.length;
  const last = LEAGUES[size - 1];
  // Leagues can arrive after the first question (saved customizations, the database).
  if (!catalogIndex || catalogIndex.size !== size || catalogIndex.last !== last) {
    const countries = new Map<string, string>();
    const topLeagues = new Map<string, League>();
    const home = new Set<string>();
    // User competitions come second, so they only fill what nothing else answers.
    for (const league of [...LEAGUES.filter((l) => !userMade(l)), ...LEAGUES.filter(userMade)]) {
      if (!topLeagues.has(league.country)) topLeagues.set(league.country, league);
      for (const club of league.clubs) {
        if (userMade(league) ? countries.has(club.id) : home.has(club.id)) continue;
        countries.set(club.id, league.country);
        if (CLUBS[club.id]?.league === league.id) home.add(club.id);
      }
    }
    catalogIndex = { size, last, countries, topLeagues };
  }
  return catalogIndex;
}
const NORMAL_NAMES = new Map<string, { name: string; normalized: string }>();
export function countryOfClub(id: string): string | undefined {
  return (
    competitionCatalog().countries.get(id) ??
    (CLUBS[id] ? getLeague(CLUBS[id]!.league).country : undefined)
  );
}
export function topLeague(country: string) {
  return competitionCatalog().topLeagues.get(country);
}

/** Identidade física de clubes importados em mais de um campeonato; IDs dos saves são preservados. */
export function sameClub(a: string, b: string): boolean {
  if (a === b) return true;
  if (countryOfClub(a) !== countryOfClub(b)) return false;
  const source = (id: string) => CLUBS[id]?.sourceTeamId ?? id.match(/_(\d{5,})$/)?.[1];
  if (source(a) && source(a) === source(b)) return true;
  const normalize = (id: string) => {
    const name = CLUBS[id]?.name ?? id;
    const cached = NORMAL_NAMES.get(id);
    if (cached?.name === name) return cached.normalized;
    const normalized = name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/gi, "")
      .toLowerCase();
    NORMAL_NAMES.set(id, { name, normalized });
    return normalized;
  };
  return normalize(a) === normalize(b);
}

/** Uma única fotografia: tabelas reais do jogador e temporadas determinísticas dos demais clubes. */
export function seasonTables(state: CareerState, actual: TableRow[]): Record<string, TableRow[]> {
  const country = getLeague(state.leagueId).country;
  const selected = LEAGUES.filter(
    (l) => l.country === country || topLeague(l.country)?.id === l.id,
  );
  return Object.fromEntries(
    selected.map((l) => [
      l.id,
      l.id === state.leagueId
        ? actual
        : simulateDivisionTable(
            leagueClubIds(state, l.id),
            l.country,
            `season-${state.season}-${l.id}`,
            l.id,
          ),
    ]),
  );
}

export function leagueQualificationPreview(
  state: CareerState,
  table: TableRow[],
): CompetitionQualification[] {
  const league = getLeague(state.leagueId);
  if (REGIONAL_LINKS[league.id]) return [];
  if (topLeague(league.country)?.id !== league.id) return [];
  return resolveQualifications(
    state,
    { [league.id]: table },
    state.cups ?? [],
    state.leagueClubs,
    state.season + 1,
  );
}

/** Sem entradas duplicadas: vaga pela copa passa ao próximo colocado quando necessário. */
export function resolveQualifications(
  state: CareerState,
  tables: Record<string, TableRow[]>,
  cups: CupState[],
  composition = state.leagueClubs,
  season = state.season + 1,
): CompetitionQualification[] {
  const entries: CompetitionQualification[] = [];
  const year = calendarYear(state);
  const add = (
    clubId: string | undefined,
    competitionId: string,
    name: string,
    phase: CompetitionQualification["phase"],
    reason: string,
  ) => {
    if (
      !clubId ||
      !CLUBS[clubId] ||
      entries.some((e) => e.competitionId === competitionId && sameClub(e.clubId, clubId))
    )
      return;
    entries.push({ clubId, competitionId, name, phase, reason, season });
  };
  const champion = (id: string) => cups.find((c) => c.competitionId === id)?.winner ?? undefined;
  const eps = new Map<string, { points: number; clubs: Set<string> }>();
  if (year > 2026)
    for (const cup of cups.filter(
      (c) =>
        c.competitionId === "continental:UEFA" ||
        c.competitionId === "secondary:UEFA" ||
        c.competitionId === "conference:UEFA",
    )) {
      const score = (id: string, points: number) => {
        const country = countryOfClub(id);
        if (!country) return;
        const row = eps.get(country) ?? { points: 0, clubs: new Set<string>() };
        row.points += points;
        row.clubs.add(id);
        eps.set(country, row);
      };
      for (const group of cup.groups ?? [])
        for (const m of group.matches)
          if (m.hg !== null && m.ag !== null) {
            score(m.home, m.hg > m.ag ? 3 : m.hg === m.ag ? 1 : 0);
            score(m.away, m.ag > m.hg ? 3 : m.hg === m.ag ? 1 : 0);
          }
      for (const t of cup.ties)
        if (t.hg !== null && t.ag !== null) {
          score(t.home, t.hg > t.ag ? 3 : 0);
          score(t.away, t.ag > t.hg ? 3 : 0);
        }
    }
  const epsCountries = [...eps]
    .sort(
      ([a, x], [b, y]) => y.points / y.clubs.size - x.points / x.clubs.size || a.localeCompare(b),
    )
    .slice(0, 2)
    .map(([country]) => country);
  for (const league of LEAGUES) {
    if (topLeague(league.country)?.id !== league.id || !tables[league.id]) continue;
    const rules = countryRegulation(league.country, year),
      confed = rules.confederation;
    if (epsCountries.includes(league.country)) {
      rules.primary++;
      rules.primaryDirect++;
    }
    if (!confed) continue;
    const primary = primaryCompetitionId(confed),
      name = CONTINENTAL_NAMES[confed];
    const ranks = tables[league.id]!.map((r) => r.clubId);
    const nextTop = composition?.[league.id] ?? league.clubs.map((c) => c.id);
    const eligible = (id: string) => nextTop.some((other) => sameClub(id, other));
    const cup = cups.find((c) => c.competitionId === nationalCompetitionId(league.country));
    const cupWinners = [
      cup?.winner,
      ...(rules.cupBerths > 1 ? (cup?.finalists ?? []).filter((id) => id !== cup?.winner) : []),
    ].filter((id): id is string => Boolean(id));
    if (confed === "CONMEBOL") {
      // O campeão e o vice da Copa do Brasil precisam disputar a Série A seguinte.
      for (const [index, id] of cupWinners.entries())
        if (eligible(id))
          add(
            id,
            primary,
            name,
            index === 0 || !cupWinners[0] || !eligible(cupWinners[0]) ? "principal" : "preliminar",
            `${index === 0 ? "Campeão" : "Vice"} da ${rules.domesticCup}`,
          );
      for (const id of [champion(primary), champion(secondaryCompetitionId(confed))])
        if (id && countryOfClub(id) === league.country && eligible(id))
          add(id, primary, name, "principal", "Campeão continental da temporada anterior");
    }
    if (confed === "UEFA")
      for (const id of [champion(primary), champion(secondaryCompetitionId(confed))])
        if (id && countryOfClub(id) === league.country)
          add(id, primary, name, "principal", "Campeão continental da temporada anterior");
    // Reservar a vaga da copa não exige que a copa já tenha terminado: a zona da liga continua legível.
    const titleHolders = [
      ...new Set(
        [champion(primary), champion(secondaryCompetitionId(confed))].filter(
          (id): id is string => Boolean(id) && countryOfClub(id!) === league.country,
        ),
      ),
    ];
    const extraChampions =
      confed === "CONMEBOL"
        ? titleHolders.filter(eligible).length
        : confed === "UEFA"
          ? titleHolders.filter(
              (id) => !ranks.slice(0, rules.primary).some((club) => sameClub(club, id)),
            ).length
          : 0;
    const cupAvailable = rules.cupBerths && confed === "CONMEBOL";
    const primaryLeagueQuota = Math.max(0, rules.primary - (cupAvailable ? rules.cupBerths : 0));
    const desired =
      cupAvailable && cup?.winner
        ? rules.primary + extraChampions
        : primaryLeagueQuota + extraChampions;
    const directQuota =
      rules.primaryDirect - (cupAvailable && !cup?.winner ? 1 : 0) + extraChampions;
    for (const id of ranks) {
      if (
        entries.filter(
          (e) => e.competitionId === primary && countryOfClub(e.clubId) === league.country,
        ).length >= desired
      )
        break;
      if (eligible(id))
        add(
          id,
          primary,
          name,
          entries.filter(
            (e) =>
              e.competitionId === primary &&
              countryOfClub(e.clubId) === league.country &&
              e.phase === "principal",
          ).length < directQuota
            ? "principal"
            : "preliminar",
          `${ranks.indexOf(id) + 1}º na ${league.name}`,
        );
    }
    const secondary = secondaryCompetitionId(confed),
      secondaryName = SECONDARY_NAMES[confed];
    const primaryIds = entries.filter((e) => e.competitionId === primary).map((e) => e.clubId);
    const free = (id: string) => eligible(id) && !primaryIds.some((other) => sameClub(id, other));
    if (secondaryName && rules.secondary) {
      if (
        confed !== "CONMEBOL" &&
        cup?.winner &&
        (confed === "UEFA" ? !primaryIds.some((id) => sameClub(id, cup.winner!)) : free(cup.winner))
      )
        add(cup.winner, secondary, secondaryName, "principal", `Campeão da ${rules.domesticCup}`);
      for (const id of ranks) {
        if (
          entries.filter(
            (e) => e.competitionId === secondary && countryOfClub(e.clubId) === league.country,
          ).length >= rules.secondary
        )
          break;
        if (free(id))
          add(
            id,
            secondary,
            secondaryName,
            "principal",
            `${ranks.indexOf(id) + 1}º na ${league.name}`,
          );
      }
    }
    if (confed === "UEFA" && rules.primary) {
      const id = ranks.find(
        (id) =>
          free(id) && !entries.some((e) => e.competitionId === secondary && sameClub(id, e.clubId)),
      );
      add(
        id,
        "conference:UEFA",
        "Conference League",
        "preliminar",
        "Próximo colocado elegível na liga",
      );
    }
    if (confed === "CONCACAF") {
      if (rules.cupBerths && cup?.winner)
        add(cup.winner, primary, name, "preliminar", `Campeão da ${rules.domesticCup}`);
      if (rules.primary === 0)
        for (const id of ranks.slice(0, league.country === "Costa Rica" ? 4 : 3))
          add(
            id,
            "regional_path:CONCACAF",
            league.country === "Jamaica" ? "Copa do Caribe" : "Copa Centro-Americana",
            "principal",
            "Classificação nacional para torneio regional",
          );
    }
    if (rules.domesticCup)
      for (const id of nextTop)
        add(
          id,
          nationalCompetitionId(league.country),
          rules.domesticCup,
          "principal",
          "Participante da primeira divisão nacional",
        );
  }
  // Classificação regional CONCACAF: resultados do torneio, sem vagas diretas fictícias pela liga local.
  const regionalPath = cups.find((c) => c.competitionId === "regional_path:CONCACAF");
  if (regionalPath?.winner) {
    const ordered = [
      regionalPath.winner,
      ...(regionalPath.finalists ?? []),
      ...[...regionalPath.ties].sort((a, b) => b.round - a.round).flatMap((t) => [t.home, t.away]),
    ].filter((id, i, all) => all.indexOf(id) === i);
    let central = 0,
      caribbean = 0;
    for (const id of ordered) {
      const isCaribbean = countryOfClub(id) === "Jamaica";
      if (isCaribbean ? caribbean >= 3 : central >= 6) continue;
      add(
        id,
        primaryCompetitionId("CONCACAF"),
        CONTINENTAL_NAMES.CONCACAF,
        "preliminar",
        "Classificado no torneio regional CONCACAF",
      );
      if (isCaribbean) caribbean++;
      else central++;
    }
  }
  // Without the national tables the career is abroad, and only Série A is known.
  const national = SERIE_D_IDS.some((id) => tables[id]);
  const top = composition?.["bra"] ?? getLeague("bra").clubs.map((c) => c.id);
  const higher = [
    ...top,
    ...["bra2", "bra3"].flatMap((id) => composition?.[id] ?? getLeague(id).clubs.map((c) => c.id)),
  ];
  const inside = (clubs: string[], id: string) => clubs.some((other) => sameClub(id, other));
  for (const [leagueId, link] of Object.entries(REGIONAL_LINKS)) {
    if (!national && !tables[leagueId]) continue;
    const ordered = stateRanking(link.state, tables, cups);
    const through = tables[leagueId] ? getLeague(leagueId).name : `estadual (${link.state})`;
    for (const id of ordered.filter((id) => !inside(higher, id)).slice(0, link.slots))
      add(id, SERIE_D_ENTRY, "Brasileirão Série D", "principal", `Classificação no ${through}`);
    // Clubs of Série A enter by the league and leave the place of the state to the next one.
    for (const id of ordered.filter((id) => !inside(top, id)).slice(0, link.cupSlots))
      add(
        id,
        nationalCompetitionId("Brasil"),
        "Copa do Brasil",
        "principal",
        `Finalista do ${through}`,
      );
  }
  return entries;
}

/** Mata-mata dos estaduais após a liga. O Capixaba classifica oito e decide em ida/volta. */
export function regionalFinals(
  state: CareerState,
  tables: Record<string, TableRow[]>,
): { cups: CupState[]; playoffs: NonNullable<CompetitionSeasonRecord["playoffs"]> } {
  const cups: CupState[] = [],
    playoffs: NonNullable<CompetitionSeasonRecord["playoffs"]> = [];
  for (const id of Object.keys(REGIONAL_LINKS)) {
    const rows = tables[id];
    if (!rows?.length) continue;
    let contenders = rows.slice(0, id === "x5686" ? 8 : 4).map((r) => r.clubId);
    let finalists: string[] = [];
    while (contenders.length > 1) {
      if (contenders.length === 2) finalists = [...contenders];
      const next: string[] = [];
      for (let i = 0; i < Math.floor(contenders.length / 2); i++) {
        const a = contenders[i]!,
          b = contenders[contenders.length - 1 - i]!;
        const result = competitionPlayoff(
          a,
          b,
          `state-${state.season}-${id}-${contenders.length}-${a}`,
        );
        if (id === "x5686" && contenders.length === 8 && result.penalties) {
          result.winner = a;
          result.penalties = false;
        }
        playoffs.push(result);
        next.push(result.winner);
      }
      if (contenders.length % 2) next.push(contenders[Math.floor(contenders.length / 2)]!);
      contenders = next;
    }
    cups.push({
      id: "regional",
      competitionId: `regional:${id}`,
      name: getLeague(id).name,
      stage: 3,
      ties: [],
      out: contenders[0] !== state.clubId,
      winner: contenders[0]!,
      finalists,
      everyRounds: 1,
    });
  }
  return { cups, playoffs };
}

/**
 * The clubs of a state from best to worst: its championship first; then, for the places left
 * or while the catalogue lacks that championship, where they ended in the national divisions.
 */
function stateRanking(uf: string, tables: Record<string, TableRow[]>, cups: CupState[]): string[] {
  const leagueId = Object.keys(REGIONAL_LINKS).find((id) => REGIONAL_LINKS[id]!.state === uf)!;
  const cup = cups.find((c) => c.competitionId === `regional:${leagueId}`);
  const serieD = SERIE_D_IDS.flatMap((id) => tables[id] ?? []);
  const nationals = [
    ...["bra", "bra2", "bra3"].flatMap((id) => (tables[id] ?? []).map((r) => r.clubId)),
    ...campaignOrder({ all: serieD }, [], [...serieD.map((r) => r.clubId)]),
  ].filter((id) => stateOf(id) === uf);
  const ranking: string[] = [];
  for (const id of [
    ...(cup?.winner ? [cup.winner] : []),
    ...(cup?.finalists ?? []),
    ...(tables[leagueId]?.map((r) => r.clubId) ?? []),
    ...nationals,
  ])
    if (!ranking.some((other) => sameClub(other, id))) ranking.push(id);
  return ranking;
}

/**
 * Série D of the next year, 96 clubs: the ones that fell from Série C, the places of the 27
 * states, who reached the third phase, and the best campaigns until it is full (the CBF uses
 * its ranking of clubs here, which the game does not have). Then the groups are drawn again.
 */
export function applyRegionalEntries(
  state: CareerState,
  composition: Record<string, string[]>,
  entries: CompetitionQualification[],
  tables: Record<string, TableRow[]>,
  knockout?: PostSeasonResult,
): { leagueId: string; leagueClubs: Record<string, string[]>; admitted: string[] } {
  const clubsOf = (id: string) => composition[id] ?? leagueClubIds(state, id);
  const higher = ["bra", "bra2", "bra3"].flatMap(clubsOf);
  /** After promotion and relegation: without the six that went up, with the ones that fell. */
  const current = SERIE_D_IDS.flatMap(clubsOf);
  const ranked = SERIE_D_IDS.flatMap((id) => tables[id] ?? []);
  const played = new Set(ranked.map((r) => r.clubId));
  const campaign = campaignOrder(
    { all: ranked },
    knockout?.ties ?? [],
    current.filter((id) => played.has(id)),
  );
  const second = (knockout?.ties ?? []).filter((t) => t.stage === "d-b");
  const mine = current.includes(state.clubId);
  // Saves from before could carry the championship of the club the manager left.
  const regional =
    state.regionalLeagueId && clubsOf(state.regionalLeagueId).includes(state.clubId)
      ? state.regionalLeagueId
      : undefined;
  // A manager who came from a state championship can fall back to it; any other club has no
  // league below, so it keeps its place.
  const safe =
    mine && (!regional || second.some((t) => t.home === state.clubId || t.away === state.clubId));

  const chosen: string[] = [];
  const admit = (id: string) => {
    // One club, one place: the career's own id wins, then the one already in Série D.
    const club = sameClub(id, state.clubId)
      ? state.clubId
      : (current.find((other) => sameClub(other, id)) ?? id);
    if (higher.some((other) => sameClub(other, club))) return;
    if (!chosen.some((other) => sameClub(other, club))) chosen.push(club);
  };
  const size = SERIE_D_IDS.reduce((n, id) => n + getLeague(id).clubs.length, 0);
  if (safe) admit(state.clubId);
  for (const id of current) if (played.size && !played.has(id)) admit(id);
  for (const e of entries) if (e.competitionId === SERIE_D_ENTRY) admit(e.clubId);
  for (const tie of second) admit(tie.winner);
  for (const id of [...campaign, ...current]) if (chosen.length < size) admit(id);
  // Only a catalogue with fewer clubs than places gets here.
  for (const id of Object.keys(REGIONAL_LINKS).flatMap(
    (l) => tables[l]?.map((r) => r.clubId) ?? [],
  ))
    if (chosen.length < size) admit(id);

  const groups = drawSerieDGroups(chosen.slice(0, size));
  const leagueClubs = {
    ...Object.fromEntries(Object.entries(composition).map(([id, clubs]) => [id, [...clubs]])),
    ...Object.fromEntries(SERIE_D_IDS.map((id, i) => [id, groups[i]!])),
  };
  const group = SERIE_D_IDS.find((_, i) => groups[i]!.includes(state.clubId));
  return {
    leagueId: group ?? (mine && regional ? regional : state.leagueId),
    leagueClubs,
    admitted: groups.flat().filter((id) => !current.includes(id)),
  };
}

export function seasonCompetitionRecord(
  state: CareerState,
  tables: Record<string, TableRow[]>,
  cups: CupState[],
  move: PyramidMove | null,
  regionalPlayoffs: NonNullable<CompetitionSeasonRecord["playoffs"]>,
): CompetitionSeasonRecord {
  const continentalPoints = new Map<string, number>();
  const addPoints = (clubId: string, points: number) => {
    continentalPoints.set(clubId, (continentalPoints.get(clubId) ?? 0) + points);
  };
  for (const cup of cups) {
    if (cup.id !== "continental") continue;
    for (const g of cup.groups ?? [])
      for (const m of g.matches) {
        if (m.hg === null || m.ag === null) continue;
        addPoints(m.home, m.hg > m.ag ? 3 : m.hg === m.ag ? 1 : 0);
        addPoints(m.away, m.ag > m.hg ? 3 : m.hg === m.ag ? 1 : 0);
      }
    for (const t of cup.ties)
      if (t.hg !== null && t.ag !== null) {
        const winner = t.hg > t.ag ? t.home : t.away;
        addPoints(winner, 3);
      }
    if (cup.winner) addPoints(cup.winner, 5);
  }
  return {
    season: state.season,
    year: calendarYear(state),
    champions: {
      ...Object.fromEntries(
        Object.entries(tables)
          .filter(([, rows]) => rows.length)
          .map(([id, rows]) => [`league:${id}`, rows[0]!.clubId]),
      ),
      ...Object.fromEntries(
        cups.filter((c) => c.winner).map((c) => [c.competitionId ?? c.id, c.winner!]),
      ),
      ...Object.fromEntries(
        Object.entries(move?.knockouts ?? {}).map(([id, k]) => [`competition:${id}`, k.champion]),
      ),
    },
    continentalPoints: nullPrototypeRecord(continentalPoints),
    tables: Object.fromEntries(
      Object.entries(tables).filter(
        ([id]) => getLeague(id).country === getLeague(state.leagueId).country,
      ),
    ),
    playoffs: [...(move?.playoffs ?? []), ...regionalPlayoffs],
  };
}
