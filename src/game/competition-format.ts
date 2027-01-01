/** How a competition is really played: groups, legs and who meets whom. Data and pure rules. */
import { competitionScore } from "./competition-match";
import { REGULATION_SOURCES } from "./competition-regulations";
import { SERIE_D_IDS } from "./data/serie-d";
import { makeRng } from "./rng";
import type { CareerState, PostSeasonState, PostSeasonTie, TableRow } from "./types";

export interface CompetitionFormat {
  id: string;
  name: string;
  /** Leagues that play the first phase side by side; each one is a group. */
  groups: readonly string[];
  /** Clubs of each group that go on. */
  qualifiers: number;
  /** Stages after the groups. Stages of the same step are played on the same rounds. */
  steps: readonly (readonly string[])[];
  source: string;
}

/** CBF, Série D 2026, articles 12 to 21 and Annex B. */
const SERIE_D: CompetitionFormat = {
  id: "bra-serie-d",
  name: "Brasileirão Série D",
  groups: SERIE_D_IDS,
  qualifiers: 4,
  steps: [["d-b"], ["d-c"], ["d-d"], ["d-qf"], ["d-sf", "d-po"], ["d-f"]],
  source: REGULATION_SOURCES.serieD,
};

export function formatFor(leagueId: string): CompetitionFormat | undefined {
  return SERIE_D_IDS.includes(leagueId) ? SERIE_D : undefined;
}

/** `away` decides at home: it receives the second leg. */
export interface PostSeasonPair {
  id: string;
  stage: string;
  home: string;
  away: string;
}

type Campaign = Pick<TableRow, "clubId" | "pts" | "w" | "gf" | "ga">;
const better = (a: Campaign, b: Campaign) =>
  b.pts - a.pts ||
  b.w - a.w ||
  b.gf - b.ga - (a.gf - a.ga) ||
  b.gf - a.gf ||
  a.clubId.localeCompare(b.clubId);

/** Every match so far, groups and knock-out, best campaign first. The last tie-break is the id. */
export function campaignOrder(
  groups: Record<string, TableRow[]>,
  ties: readonly PostSeasonTie[],
  clubs: readonly string[],
): string[] {
  const campaign = new Map<string, Campaign>(
    Object.values(groups)
      .flat()
      // Old records keep only the order of the clubs.
      .map((r) => [
        r.clubId,
        { clubId: r.clubId, pts: r.pts ?? 0, w: r.w ?? 0, gf: r.gf ?? 0, ga: r.ga ?? 0 },
      ]),
  );
  const add = (clubId: string, gf: number, ga: number) => {
    const row = campaign.get(clubId) ?? { clubId, pts: 0, w: 0, gf: 0, ga: 0 };
    campaign.set(clubId, {
      clubId,
      pts: row.pts + (gf > ga ? 3 : gf === ga ? 1 : 0),
      w: row.w + (gf > ga ? 1 : 0),
      gf: row.gf + gf,
      ga: row.ga + ga,
    });
  };
  for (const { home, away, first, second } of ties) {
    add(home, first.hg, first.ag);
    add(away, first.ag, first.hg);
    add(away, second.hg, second.ag);
    add(home, second.ag, second.hg);
  }
  return clubs
    .map((clubId) => campaign.get(clubId) ?? { clubId, pts: 0, w: 0, gf: 0, ga: 0 })
    .sort(better)
    .map((row) => row.clubId);
}

/** Inside each block of eight winners: 1x6, 2x5, 3x8 and 4x7 (Annex B, third phase and last 16). */
const BLOCK = [
  [0, 5],
  [1, 4],
  [2, 7],
  [3, 6],
] as const;
const number = (n: number) => String(n).padStart(2, "0");

/** The matches of one step, or none when the groups do not give a full bracket. */
export function drawStep(
  format: CompetitionFormat,
  groups: Record<string, TableRow[]>,
  ties: readonly PostSeasonTie[],
  step: number,
): PostSeasonPair[] {
  const of = (stage: string) => ties.filter((t) => t.stage === stage);
  const order = (clubs: readonly string[]) => campaignOrder(groups, ties, clubs);
  const pair = (stage: string, letter: string, i: number, clubs: readonly string[]) => {
    const [away, home] = clubs as [string, string];
    return { id: `${letter}${number(i + 1)}`, stage, home, away };
  };
  /** From the third phase on, the better campaign decides at home. */
  const seeded = (stage: string, letter: string, i: number, a: string, b: string) =>
    pair(stage, letter, i, order([a, b]));

  if (step === 0) {
    const rows = format.groups.map((id) => groups[id] ?? []);
    if (rows.some((r) => r.length < format.qualifiers)) return [];
    const at = (group: number, place: number) => rows[group]![place - 1]!.clubId;
    return Array.from({ length: rows.length / 2 }, (_, i) => i * 2).flatMap((odd, block) => {
      const even = odd + 1;
      return [
        [at(odd, 1), at(even, 4)],
        [at(even, 2), at(odd, 3)],
        [at(even, 1), at(odd, 4)],
        [at(odd, 2), at(even, 3)],
      ].map((clubs, i) => pair("d-b", "B", block * 4 + i, clubs));
    });
  }
  const previous = of(format.steps[step - 1]![0]!);
  const winners = previous.map((t) => t.winner);
  switch (format.steps[step]?.[0]) {
    case "d-c":
    case "d-d": {
      const stage = format.steps[step]![0]!;
      const letter = stage === "d-c" ? "C" : "D";
      return Array.from({ length: winners.length / 8 }, (_, block) =>
        BLOCK.map(([a, b], i) =>
          seeded(stage, letter, block * 4 + i, winners[block * 8 + a]!, winners[block * 8 + b]!),
        ),
      ).flat();
    }
    case "d-qf": {
      const s = order(winners);
      return [
        [s[0]!, s[7]!],
        [s[3]!, s[4]!],
        [s[1]!, s[6]!],
        [s[2]!, s[5]!],
      ].map((clubs, i) => pair("d-qf", "E", i, clubs));
    }
    case "d-sf": {
      const out = order(previous.map((t) => (t.winner === t.home ? t.away : t.home)));
      return [
        seeded("d-sf", "F", 0, winners[0]!, winners[1]!),
        seeded("d-sf", "F", 1, winners[2]!, winners[3]!),
        pair("d-po", "F", 2, [out[0]!, out[3]!]),
        pair("d-po", "F", 3, [out[1]!, out[2]!]),
      ];
    }
    case "d-f": {
      const finalists = of("d-sf").map((t) => t.winner);
      return [seeded("d-f", "G", 0, finalists[0]!, finalists[1]!)];
    }
    default:
      return [];
  }
}

/**
 * Closes a tie from its two scores: goal difference, then penalties. The play-off for a
 * place in Série C has no penalties; the better campaign goes up (article 21, §5).
 */
export function settleTie(
  { id, stage, home, away }: PostSeasonPair,
  first: { hg: number; ag: number },
  second: { hg: number; ag: number },
  season: number,
): PostSeasonTie {
  const difference = first.hg + second.ag - (first.ag + second.hg);
  const penalties = difference === 0 && stage !== "d-po";
  const winner =
    difference > 0
      ? home
      : difference < 0 || !penalties
        ? away
        : makeRng(`serie-d-${season}-${id}-${home}-${away}-pens`)() < 0.5
          ? home
          : away;
  return { id, stage, home, away, first, second, winner, penalties };
}

function simulateTie(pair: PostSeasonPair, season: number): PostSeasonTie {
  const seed = `serie-d-${season}-${pair.id}-${pair.home}-${pair.away}`;
  return settleTie(
    pair,
    competitionScore(pair.home, pair.away, `${seed}-1`),
    competitionScore(pair.away, pair.home, `${seed}-2`),
    season,
  );
}

export interface PostSeasonResult {
  ties: PostSeasonTie[];
  champion: string;
  runnerUp: string;
  promoted: string[];
}

/** Plays the bracket to the end. Ties already decided on the pitch count as they were. */
export function resolvePostSeason(
  format: CompetitionFormat,
  groups: Record<string, TableRow[]>,
  season: number,
  played: readonly PostSeasonTie[] = [],
): PostSeasonResult | null {
  const ties: PostSeasonTie[] = [];
  for (let step = 0; step < format.steps.length; step++) {
    const pairs = drawStep(format, groups, ties, step);
    if (!pairs.length) return null;
    ties.push(
      ...pairs.map(
        (pair) =>
          played.find((t) => t.id === pair.id && t.home === pair.home && t.away === pair.away) ??
          simulateTie(pair, season),
      ),
    );
  }
  const final = ties.at(-1)!;
  return {
    ties,
    champion: final.winner,
    runnerUp: final.winner === final.home ? final.away : final.home,
    promoted: ties.filter((t) => t.stage === "d-qf" || t.stage === "d-po").map((t) => t.winner),
  };
}

/** The knock-out in progress. A new job starts another calendar and leaves the old one behind. */
export function livePostSeason(state: CareerState): PostSeasonState | undefined {
  const post = state.postSeason;
  return post?.season === state.season && state.fixtures.some((f) => f.stage) ? post : undefined;
}
