/** Movimentação entre divisões da mesma pirâmide, sem alterar o catálogo global. */
import { CLUBS, LEAGUES, getLeague } from "./data/leagues";
import type { CareerState, TableRow } from "./types";
import { calendarYear, promotionRule, REGULATION_SOURCES } from "./competition-regulations";
import { competitionPlayoff, type CompetitionPlayoff } from "./competition-match";
import { simulateDivisionTable } from "./standings";
import {
  formatFor,
  livePostSeason,
  resolvePostSeason,
  type PostSeasonResult,
} from "./competition-format";
import { FEDERATIONS } from "./data/federations";
import { SERIE_D_IDS } from "./data/serie-d";

// Somente campeonatos masculinos de liga. Estaduais, competições históricas,
// femininas e ligas sem uma divisão parceira permanecem independentes.
export const TIERS: string[][][] = [
  [["bra"], ["bra2"], ["bra3"], SERIE_D_IDS],
  [
    ["eng"],
    ["eng2"],
    ["x4396"],
    ["x4397"],
    ["x4590"],
    ["y4681", "y4682"],
    ["y4646", "y4647", "y4648", "y5324"],
    ["y5325", "y5326", "y5225", "y5226", "y5227", "y5228", "y5327", "y5328"],
  ],
  [
    ["esp"],
    ["esp2"],
    ["x5086", "y5088"],
    ["x5087", "y5089", "y5090", "y5091", "y5092"],
    [
      "y5538",
      "y5539",
      "y5540",
      "y5541",
      "y5542",
      "y5543",
      "y5544",
      "y5545",
      "y5546",
      "y5547",
      "y5548",
      "y5549",
      "y5550",
      "y5551",
      "y5552",
      "y5553",
      "y5554",
      "y5555",
    ],
  ],
  [
    ["ita"],
    ["ita2"],
    ["y5340", "y5339", "x4398"],
    ["y4786", "y4778", "y4779", "x4645", "y4780", "y4782", "y4783", "y4784", "y4785"],
  ],
  [
    ["ger"],
    ["ger2"],
    ["x4639"],
    ["x4695", "x4746", "y4747", "y4748", "y4749"],
    [
      "y5891",
      "y5892",
      "y5893",
      "y5894",
      "y5895",
      "y5896",
      "y5897",
      "y5898",
      "y5899",
      "y5900",
      "y5901",
      "y5902",
      "y5903",
      "y5904",
    ],
  ],
  [
    ["fra"],
    ["fra2"],
    ["x4637"],
    ["x5320", "y5321", "y5322"],
    ["y5777", "y5778", "y5779", "y5780", "y5781", "y5782", "y5783", "y5784"],
  ],
  [["por"], ["por2"], ["x5216"], ["x5745", "y5746", "y5747", "y5748"]],
  [["arg"], ["arg2", "y4616a"], ["x5215", "y5523a", "y5523b", "y5523c", "y5523d"]],
  [["sco"], ["sco2"], ["x4669"], ["x4670"], ["y5095", "y5918a", "y5918b"]],
  [["tur"], ["tur2"], ["w205a", "w205b"], ["x5868", "x5869", "y5870"]],
  [["pol"], ["x4661"], ["x5709"], ["y5798", "y5799", "y5800", "y5801"]],
  [["jpn"], ["x4824"], ["x4967"]],
  [["sui"], ["x4713"], ["x5319"], ["w599", "w600", "w601"]],
  [["chi"], ["chi2"], ["x5481"]],
  [["hrv"], ["x4952"], ["x5910"]],
  [["cze"], ["x4954"], ["x5878", "y5879", "y5880"]],
  [["rou"], ["x4665"], ["x5821", "y5822", "y5823", "y5824", "y5825", "y5826", "y5827", "y5828"]],
  [["rus"], ["x4666"], ["x5217", "y5218", "y5219", "y5220"]],
  [["fin"], ["x5474"], ["x4963"]],
  [["isl"], ["x4906"], ["x5885"]],
  [["chn"], ["x4628"], ["x5310"]],
  [["ned"], ["ned2"], ["y5098"], ["y5223a", "y5223b"]],
  [["bel"], ["x4623"]],
  [
    ["gre"],
    ["x4640"],
    ["y5842", "y5843", "y5844", "y5845", "y5846", "y5847", "w582", "w583", "w693", "w694"],
  ],
  [["aut"], ["x4796"], ["y5316", "y5317", "w1239", "w1238"]],
  [["den"], ["x4683"], ["x4632"], ["y5222"]],
  [["nor"], ["x4457"], ["y5758", "y5759"]],
  [["swe"], ["x4403"], ["w563", "y4845"]],
  [["ukr"], ["x4677"]],
  [["col"], ["col2"]],
  [["uru"], ["uru2"]],
  [["srb"], ["x5074"]],
  [["per"], ["x5073"]],
  [["ecu"], ["x4957"]],
  [["mar"], ["x4657"]],
  [["isr"], ["x4966"]],
  [["hun"], ["x4965"], ["y5864", "y5865", "y5866", "y5867"]],
  [["bul"], ["x4913"], ["w175", "w176", "w177", "w178"]],
  [["svk"], ["x5314"], ["w644", "w646", "w645"]],
  [["svn"], ["x5313"], ["w794", "w795"]],
  [["irl"], ["x4757"]],
  [["ven"], ["x5659"]],
  [["ind"], ["x4797"], ["x4821"]],
  [["mas"], ["x4789"]],
  [["vie"], ["x5214"]],
  [["irn"], ["x4741"]],
  [["kor"], ["y4822"], ["y5639"], ["y5913"]],
  [["bol"], ["y4910"]],
  [["est"], ["x4958"], ["y5837"]],
  [["wal"], ["y5315a", "y5315b"]],
  [["bih"], ["y4911", "y4912"]],
  [["geo"], ["y4973"], ["y5839"]],
  [["aze"], ["w418"]],
  [["alb"], ["y4907"]],
  [["mkd"], ["y5907"]],
  [["mne"], ["y5385"]],
  [["lva"], ["y5527"]],
  [["ltu"], ["y5656"]],
  [["kaz"], ["y5652"]],
  [["uzb"], ["w1075"]],
  [["blr"], ["y4812"]],
  [["x4635"], ["y4961"]],
  [["cyp"], ["w319"]],
  [["mlt"], ["y5874"]],
  [["egy"], ["w887"]],
  [["cmr"], ["w813"]],
  [["rsa"], ["w289"]],
  [["sau"], ["w308"]],
  [["uae"], ["w303"]],
  [["qat"], ["w306"]],
  [["tha"], ["y4744"]],
  [["par"], ["y4900"]],
  [["y4659"], ["w407"]],
  [["y4655"], ["w395"]],
];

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

type League = (typeof LEAGUES)[number];
let linked: { size: number; last: League | undefined; chains: string[][][] } | undefined;
/**
 * The links of every country, only with leagues that are loaded. Leagues can arrive after
 * the first question (the pack of new leagues, the database), so this follows the list.
 */
function chains(): string[][][] {
  const size = LEAGUES.length;
  const last = LEAGUES[size - 1];
  if (!linked || linked.size !== size || linked.last !== last) {
    const known = new Set(LEAGUES.map((l) => l.id));
    linked = {
      size,
      last,
      // Without the pack of new leagues the levels around a missing one stay linked, as before.
      chains: TIERS.map((tiers) =>
        tiers.map((tier) => tier.filter((id) => known.has(id))).filter((tier) => tier.length),
      ),
    };
  }
  return linked.chains;
}
const chainOf = (leagueId: string) =>
  chains().find((tiers) => tiers.some((tier) => tier.includes(leagueId)));

export function pyramidTiers(leagueId: string): string[][] | undefined {
  return chainOf(leagueId);
}

export function slotsFor(topLeagueId: string, override?: number): number {
  if (override && override > 0) return Math.min(8, Math.floor(override));
  const rule = promotionRule(topLeagueId);
  return rule.direct + rule.playoff;
}

export function hasPyramid(leagueId: string): boolean {
  return (chainOf(leagueId)?.length ?? 0) > 1;
}

export function leagueClubIds(state: CareerState, leagueId?: string): string[] {
  const id = leagueId ?? state.leagueId;
  const saved = state.leagueClubs?.[id];
  return saved?.length ? [...saved] : getLeague(id).clubs.map((c) => c.id);
}

/** How many clubs a league has in a year. The CBF grows Série C to 24 in 2027 and 28 in 2028. */
export function leagueCapacity(leagueId: string, year: number): number {
  const size = getLeague(leagueId).clubs.length;
  return leagueId === "bra3" ? size + 4 * Math.max(0, Math.min(2028, year) - 2026) : size;
}

/** The catalogue changed the size of a league of this country since the composition was saved. */
export function compositionOutdated(
  composition: Record<string, string[]> | undefined,
  leagueId: string,
  year: number,
): boolean {
  const ids = chainOf(leagueId)?.flat() ?? [leagueId];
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
  const tiers = chainOf(leagueId);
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
  const tiers = chainOf(state.leagueId);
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
