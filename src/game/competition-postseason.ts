/** The knock-out after the groups, played on the same calendar as the league. */
import { freshNews } from "./club-league";
import { competitionScore } from "./competition-match";
import { drawStep, formatFor, livePostSeason, settleTie } from "./competition-format";
import { seasonTables } from "./competition-season";
import { stageName } from "./cup";
import { CLUBS } from "./data/leagues";
import { leagueClubIds } from "./league-clubs";
import { computeTable, generateFixtures } from "./season";
import type { CareerState, Fixture, NewsItem, PostSeasonState, PostSeasonTie } from "./types";

/** The two legs of the ties just played, read back from the calendar. */
function playedTies(state: CareerState, stages: readonly string[]): PostSeasonTie[] {
  const first = state.fixtures.filter((f) => f.leg === 1 && stages.includes(f.stage ?? ""));
  return first.flatMap((leg) => {
    const back = state.fixtures.find((f) => f.leg === 2 && f.tie === leg.tie);
    if (!back || leg.homeGoals === null || leg.awayGoals === null) return [];
    if (back.homeGoals === null || back.awayGoals === null) return [];
    return [
      settleTie(
        { id: leg.tie!, stage: leg.stage!, home: leg.home, away: leg.away },
        { hg: leg.homeGoals, ag: leg.awayGoals },
        { hg: back.homeGoals, ag: back.awayGoals },
        state.season,
      ),
    ];
  });
}

/** Cup numbering, for the names of the stages: 0 is the last 16. */
const stageNumber = (step: number) => step - 2;

function tieNews(state: CareerState, tie: PostSeasonTie, name: string, step: number): NewsItem {
  const home = tie.home === state.clubId;
  const gf = home ? tie.first.hg + tie.second.ag : tie.first.ag + tie.second.hg;
  const ga = home ? tie.first.ag + tie.second.hg : tie.first.hg + tie.second.ag;
  const won = tie.winner === state.clubId;
  const champion = won && tie.stage === "d-f";
  const rival = CLUBS[home ? tie.away : tie.home]?.name ?? "adversário";
  // Winning the quarter-final or the play-off already takes the club up.
  const next = tie.stage === "d-po" ? null : stageName(stageNumber(step + 1));
  return {
    id: `post-${state.clubId}-${state.season}-${tie.id}`,
    season: state.season,
    round: state.round - 1,
    kind: won ? "premio" : "resultado",
    title: champion
      ? `🏆 Campeão da ${name}!`
      : `${name}: ${won ? "classificado!" : "eliminado"} (${gf}x${ga} contra ${rival})`,
    body: champion
      ? ""
      : !won
        ? `Fim de caminhada na ${stageName(stageNumber(step))}.`
        : next
          ? `${next} pela frente.`
          : "",
  };
}

/**
 * Called when the calendar is over. Draws the next stage while the club is alive;
 * otherwise the season can close, and the rest of the bracket is resolved there.
 */
export function advancePostSeason(state: CareerState): { state: CareerState; playing: boolean } {
  const format = formatFor(state.leagueId);
  // A save with its own number of places goes up by the table, as before.
  if (!format || state.pyramidSlots) return { state, playing: false };

  const live = livePostSeason(state);
  let post: PostSeasonState;
  let next = state;
  let step = 0;
  if (live) {
    const current = format.steps.findIndex((stages) => stages.includes(live.stage));
    const played = playedTies(state, format.steps[current] ?? []);
    post = { ...live, ties: [...live.ties, ...played] };
    const mine = played.find((t) => t.home === state.clubId || t.away === state.clubId);
    const shootouts = new Map(played.filter((t) => t.penalties).map((t) => [t.id, t.winner]));
    next = {
      ...state,
      fixtures: state.fixtures.map((f) =>
        f.leg === 2 && shootouts.has(f.tie!)
          ? { ...f, pens: shootouts.get(f.tie!) === f.home ? "home" : "away" }
          : f,
      ),
      news: mine
        ? [...freshNews(state, [tieNews(state, mine, format.name, current)]), ...state.news].slice(
            0,
            60,
          )
        : state.news,
    };
    step = current + 1;
  } else {
    const tables = seasonTables(state, computeTable(state));
    post = {
      formatId: format.id,
      season: state.season,
      groups: Object.fromEntries(format.groups.map((id) => [id, tables[id] ?? []])),
      ties: [],
      stage: "",
    };
  }
  const pairs = drawStep(format, post.groups, post.ties, step);
  if (!pairs.some((p) => p.home === state.clubId || p.away === state.clubId))
    // Out before the knock-out: nothing was played, so there is nothing to keep.
    return { state: live ? { ...next, postSeason: post } : state, playing: false };

  const leg = (number: 1 | 2): Fixture[] =>
    pairs.map((p) => ({
      round: state.round + number - 1,
      home: number === 1 ? p.home : p.away,
      away: number === 1 ? p.away : p.home,
      homeGoals: null,
      awayGoals: null,
      stage: p.stage,
      tie: p.id,
      leg: number,
    }));
  return {
    state: {
      ...next,
      postSeason: { ...post, stage: format.steps[step]![0]! },
      fixtures: [...next.fixtures, ...leg(1), ...leg(2)],
    },
    playing: true,
  };
}

/**
 * Another group as it stands today. The matches are the ones that close the season
 * (seasonTables), put on the calendar, so the group ends here as it ends there.
 */
export function groupCareer(career: CareerState, leagueId: string): CareerState {
  if (leagueId === career.leagueId) return career;
  const seed = `season-${career.season}-${leagueId}`;
  return {
    ...career,
    leagueId,
    fixtures: generateFixtures(leagueId, seed, leagueClubIds(career, leagueId)).map((f) => {
      if (f.round >= career.round) return f;
      const { hg, ag } = competitionScore(f.home, f.away, `${seed}-${f.home}-${f.away}`);
      return { ...f, homeGoals: hg, awayGoals: ag };
    }),
  };
}

export interface BracketView {
  season: number;
  /** The first club receives the first leg. Scores are missing until the match is played. */
  ties: (Pick<PostSeasonTie, "id" | "stage" | "home" | "away"> &
    Partial<Pick<PostSeasonTie, "first" | "second" | "winner" | "penalties">>)[];
}

/** The bracket being played or, before it starts, the one of last season. */
export function bracketView(career: CareerState): BracketView | null {
  const live = livePostSeason(career);
  if (live) {
    const done = new Set(live.ties.map((t) => t.id));
    const legs = career.fixtures.filter((f) => f.tie && !done.has(f.tie));
    return {
      season: career.season,
      ties: [
        ...live.ties,
        ...legs
          .filter((f) => f.leg === 1)
          .map((f) => ({
            id: f.tie!,
            stage: f.stage!,
            home: f.home,
            away: f.away,
            ...(f.homeGoals === null || f.awayGoals === null
              ? {}
              : { first: { hg: f.homeGoals, ag: f.awayGoals } }),
          })),
      ],
    };
  }
  const last = career.competitionHistory?.at(-1);
  const ties = (last?.playoffs ?? []).filter((t): t is PostSeasonTie => "stage" in t);
  return last && ties.length ? { season: last.season, ties } : null;
}
