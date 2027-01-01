/** Movimentação entre divisões da mesma pirâmide, sem alterar o catálogo global. */
import { CLUBS, getLeague } from "./data/leagues";
import type { CareerState, TableRow } from "./types";
import { calendarYear, REGULATION_SOURCES } from "./competition-regulations";
import { leagueCapacity, leagueClubIds } from "./league-clubs";
import { promotionRule } from "./promotion-rules";
import { pyramidTiers } from "./pyramid-tiers";
import { competitionPlayoff, type CompetitionPlayoff } from "./competition-match";
import { simulateDivisionTable } from "./standings";
import {
  formatFor,
  livePostSeason,
  resolvePostSeason,
  type PostSeasonResult,
} from "./competition-format";
import { FEDERATIONS } from "./data/federations";

export { pyramidTiers, TIERS } from "./pyramid-tiers";

/** Estaduais classificam para o nacional; são competições paralelas, não uma Série E. */
export const REGIONAL_LINKS: Record<
  string,
  { state: string; slots: number; cupSlots: number; source: string; adapted: boolean }
> = Object.fromEntries(
  FEDERATIONS.map(({ uf, leagueId, serieD, cup }) => [
    leagueId,
    {
      state: uf,
      slots: serieD,
      cupSlots: cup,
      source: uf === "ES" ? REGULATION_SOURCES.capixaba : REGULATION_SOURCES.serieD,
      adapted: uf !== "ES",
    },
  ]),
);

/** Reserve and youth sides do not go up: "Jong Ajax", "Real Sociedad C", "Columbus Crew 2". */
const RESERVE_SIDE = /(?:^|\s)(?:U\d\d|Jong|Talang)(?=\s|$)|\s(?:II|III|B|C|[23]|Reserves)$/;

export function slotsFor(topLeagueId: string, override?: number): number {
  if (override && override > 0) return Math.min(8, Math.floor(override));
  const rule = promotionRule(topLeagueId);
  return rule.direct + rule.playoff;
}

export function hasPyramid(leagueId: string): boolean {
  return (pyramidTiers(leagueId)?.length ?? 0) > 1;
}

/** The catalogue changed the size of a league of this country since the composition was saved. */
export function compositionOutdated(
  composition: Record<string, string[]> | undefined,
  leagueId: string,
  year: number,
): boolean {
  const ids = pyramidTiers(leagueId)?.flat() ?? [leagueId];
  return ids.some(
    (id) => composition?.[id] && composition[id]!.length !== leagueCapacity(id, year),
  );
}

export type PyramidZone = "acesso" | "playoff" | "rebaixamento" | null;
export function pyramidZones(
  leagueId: string,
  size: number,
  override?: number,
  season = 1,
): PyramidZone[] {
  const tiers = pyramidTiers(leagueId);
  if (!tiers) return Array(size).fill(null);
  const index = tiers.findIndex((tier) => tier.includes(leagueId));
  const year = calendarYear({ season });
  const zones: PyramidZone[] = Array(size).fill(null);
  const ruleFor = (id: string) =>
    override
      ? { ...promotionRule(id, year), direct: slotsFor(id, override), playoff: 0, candidates: 0 }
      : promotionRule(id, year);
  if (index > 0) {
    const groups = tiers[index]!.length;
    const base = ruleFor(tiers[index - 1]![0]!);
    const rule =
      groups > base.direct && !base.playoff
        ? { ...base, direct: 0, playoff: base.direct, candidates: groups }
        : base;
    const mine = tiers[index]!.indexOf(leagueId);
    // The same order the places are given in: every leader, then every runner-up.
    for (let i = 0; i < rule.direct + (rule.playoff ? rule.candidates : 0); i++) {
      const place = Math.floor(i / groups);
      if (i % groups === mine && place < size)
        zones[place] = i < rule.direct ? "acesso" : "playoff";
    }
  }
  if (index < tiers.length - 1) {
    const rule = ruleFor(tiers[index]![0]!);
    const total =
      leagueId === "bra3" && !override
        ? year < 2028
          ? 2
          : 6
        : rule.direct + (rule.againstUpper ? 0 : rule.playoff);
    const down = Math.min(size, Math.ceil(total / tiers[index]!.length));
    for (let i = size - down; i < size; i++) zones[i] = "rebaixamento";
    if (rule.againstUpper)
      for (let i = 1; i <= Math.ceil(rule.playoff / tiers[index]!.length); i++)
        if (size - down - i >= 0) zones[size - down - i] = "playoff";
  }
  return zones;
}

export interface PyramidMove {
  leagueId: string;
  leagueClubs: Record<string, string[]>;
  moved: "subiu" | "desceu" | null;
  promoted: string[];
  relegated: string[];
  movements: { from: string; to: string; promoted: string[]; relegated: string[] }[];
  playoffs: CompetitionPlayoff[];
  /** National champions decided by a knock-out, by competition key. */
  knockouts: Record<string, PostSeasonResult>;
}

/** Calcula todas as transferências do país sobre uma fotografia da mesma temporada. */
export function applyPyramid(
  state: CareerState,
  table: TableRow[],
  override?: number,
  tables: Record<string, TableRow[]> = {},
): PyramidMove | null {
  const tiers = pyramidTiers(state.leagueId);
  if (!tiers) return null;
  const ids = [...new Set(tiers.flat())];
  const snapshot = Object.fromEntries(ids.map((id) => [id, leagueClubIds(state, id)])) as Record<
    string,
    string[]
  >;
  const outgoing: Record<string, string[]> = Object.fromEntries(ids.map((id) => [id, []]));
  const incoming: Record<string, string[]> = Object.fromEntries(ids.map((id) => [id, []]));
  const movements: PyramidMove["movements"] = [];
  const playoffs: CompetitionPlayoff[] = [];
  const knockouts: PyramidMove["knockouts"] = {};
  const year = calendarYear(state);
  const managerRank = table.map((row) => row.clubId);
  const ownTable =
    managerRank.length === snapshot[state.leagueId]?.length &&
    new Set(managerRank).size === managerRank.length &&
    managerRank.every((club) => snapshot[state.leagueId]?.includes(club));
  const standings = Object.fromEntries(
    ids.map((id) => [
      id,
      id === state.leagueId && ownTable
        ? table
        : (tables[id] ??
          simulateDivisionTable(
            snapshot[id] ?? [],
            getLeague(id).country,
            `pyramid-${state.season}-${id}`,
            id,
          )),
    ]),
  );
  const tableOf = (id: string) => standings[id]!;
  const rankings = Object.fromEntries(ids.map((id) => [id, tableOf(id).map((r) => r.clubId)]));
  const eligible = (id: string) => !RESERVE_SIDE.test(CLUBS[id]?.name ?? "");
  const record = (from: string, to: string, promoted?: string, relegated?: string) => {
    if (promoted) {
      outgoing[from]!.push(promoted);
      incoming[to]!.push(promoted);
    }
    if (relegated) {
      outgoing[to]!.push(relegated);
      incoming[from]!.push(relegated);
    }
    let change = movements.find((m) => m.from === from && m.to === to);
    if (!change) {
      change = { from, to, promoted: [], relegated: [] };
      movements.push(change);
    }
    if (promoted) change.promoted.push(promoted);
    if (relegated) change.relegated.push(relegated);
  };

  for (let level = 0; level < tiers.length - 1; level++) {
    const upper = tiers[level]!;
    const lower = tiers[level + 1]!;
    const base = promotionRule(upper[0]!, year);
    const rule = override
      ? { ...base, direct: slotsFor(upper[0]!, override), playoff: 0, candidates: 0 }
      : lower.length > base.direct && !base.playoff
        ? { ...base, direct: 0, playoff: base.direct, candidates: lower.length }
        : base;
    /** All the leaders first, then all the runners-up. */
    const candidatePool = (start: number, count: number) =>
      Array.from({ length: count }, (_, i) => {
        const at = start + i;
        const ranked = rankings[lower[at % lower.length]!]!.filter(eligible);
        return ranked[Math.floor(at / lower.length)];
      }).filter((id): id is string => Boolean(id));
    const format = override ? undefined : formatFor(lower[0]!);
    const postSeason =
      format &&
      resolvePostSeason(
        format,
        Object.fromEntries(lower.map((id) => [id, tableOf(id)])),
        state.season,
        livePostSeason(state)?.ties,
      );
    const promoted = candidatePool(0, rule.direct);
    let contenders = candidatePool(rule.direct, rule.candidates);
    const decide = (a: string, b: string, index: number) => {
      const result = competitionPlayoff(
        a,
        b,
        `access-${state.season}-${upper[0]}-${index}-${a}-${b}`,
      );
      // Série B: igualdade no agregado favorece a melhor campanha.
      if (upper[0] === "bra" && result.penalties) {
        result.winner = a;
        result.penalties = false;
      }
      playoffs.push(result);
      return result.winner;
    };
    if (!override && upper[0] === "bra2") {
      // Série C: oito classificados, dois quadrangulares, os dois primeiros sobem.
      const [first, second] = [
        [0, 3, 4, 7],
        [1, 2, 5, 6],
      ].map((group) =>
        simulateDivisionTable(
          group.map((i) => contenders[i]).filter((id): id is string => Boolean(id)),
          "Brasil",
          `serie-c-${state.season}-${group[0]}`,
        ).map((r) => r.clubId),
      );
      promoted.push(...first!.slice(0, 2), ...second!.slice(0, 2));
      if (first![0] && second![0]) {
        // The winners of the two groups play the title over two legs.
        const final = competitionPlayoff(first![0], second![0], `serie-c-${state.season}-final`);
        playoffs.push(final);
        knockouts["bra-serie-c"] = {
          ties: [{ ...final, id: "C-F", stage: "c-f" }],
          champion: final.winner,
          runnerUp: final.winner === final.home ? final.away : final.home,
          promoted: [...promoted],
        };
      }
    } else if (postSeason) {
      promoted.push(...postSeason.promoted);
      playoffs.push(...postSeason.ties);
      knockouts[format!.id] = postSeason;
    } else if (rule.playoff) {
      while (contenders.length > rule.playoff) {
        // Os melhores têm folga quando o número de candidatos não é potência de dois (EFL: 3º/4º).
        let count = 1;
        while (count * 2 < contenders.length) count *= 2;
        const byeCount = 2 * count - contenders.length;
        const next = contenders.slice(0, byeCount);
        const playing = contenders.slice(byeCount);
        for (let i = 0; i < playing.length / 2; i++)
          next.push(decide(playing[i]!, playing[playing.length - 1 - i]!, playoffs.length));
        contenders = next;
      }
      if (rule.againstUpper) {
        for (let i = 0; i < contenders.length; i++) {
          const upperId = upper[i % upper.length]!,
            defender = rankings[upperId]!.at(-1 - rule.direct - i);
          if (defender && decide(contenders[i]!, defender, playoffs.length) === contenders[i])
            record(
              lower.find((id) => snapshot[id]!.includes(contenders[i]!))!,
              upperId,
              contenders[i],
              defender,
            );
        }
      } else promoted.push(...contenders);
    }
    const downCount = !override && upper[0] === "bra3" ? (year < 2028 ? 2 : 6) : promoted.length;
    for (let i = 0; i < Math.max(promoted.length, downCount); i++) {
      const promotion = promoted[i],
        from = promotion
          ? lower.find((id) => snapshot[id]!.includes(promotion))!
          : lower[i % lower.length]!;
      const to = upper[i % upper.length]!,
        relegation =
          i < downCount ? rankings[to]!.at(-1 - Math.floor(i / upper.length)) : undefined;
      if (promotion || relegation) record(from, to, promotion, relegation);
    }
  }
  if (!movements.length) return null;
  const leagueClubs = Object.fromEntries(
    ids.map((id) => [
      id,
      [...snapshot[id]!.filter((club) => !outgoing[id]?.includes(club)), ...(incoming[id] ?? [])],
    ]),
  ) as Record<string, string[]>;
  const myPromotion = movements.find((m) => m.promoted.includes(state.clubId));
  const myRelegation = movements.find((m) => m.relegated.includes(state.clubId));
  const moved = myPromotion ? "subiu" : myRelegation ? "desceu" : null;
  return {
    leagueId: myPromotion?.to ?? myRelegation?.from ?? state.leagueId,
    leagueClubs,
    moved,
    promoted: movements.flatMap((m) => m.promoted),
    relegated: movements.flatMap((m) => m.relegated),
    movements,
    playoffs,
    knockouts,
  };
}
