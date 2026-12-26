/** The matches of one club in a cup: what is still to come, then what it has played. */
import type { CupState } from "@/game/types";

export interface CupGame {
  home: string;
  away: string;
  /** Nothing until it is played. A shoot-out keeps the level score of the match. */
  score: string | null;
  pens: [string, string] | null;
  /** The knockout stage, or the group and its round. */
  stage: number | { group: string; round: number };
}

type Tie = { hg: number | null; ag: number | null; pens?: string };

/**
 * The save adds one goal to whoever wins on penalties, so that the higher score
 * always goes through. The reader sees the match as it ended, and the kicks apart.
 */
export function tieScore({ hg, ag, pens }: Tie): Pick<CupGame, "score" | "pens"> {
  if (hg === null || ag === null) return { score: null, pens: null };
  const [a, b] = pens?.split("x") ?? [];
  if (!a || !b) return { score: `${hg}–${ag}`, pens: null };
  const level = Math.min(hg, ag);
  return { score: `${level}–${level}`, pens: [a, b] };
}

export function cupRun(cup: CupState, clubId: string): CupGame[] {
  const mine = ({ home, away }: { home: string; away: string }) =>
    home === clubId || away === clubId;
  const games = [
    ...cup.ties.filter(mine).map((tie) => ({ ...tie, stage: tie.round, order: tie.round })),
    ...(cup.groups ?? []).flatMap((group) =>
      group.matches.filter(mine).map((match) => ({
        ...match,
        stage: { group: group.label, round: match.round + 1 },
        // After the qualifying round, which is stage -3, and before the round of 16.
        order: -2 + match.round / 10,
      })),
    ),
  ];
  const toPlay = games.filter((g) => g.hg === null).sort((a, b) => a.order - b.order);
  const played = games.filter((g) => g.hg !== null).sort((a, b) => b.order - a.order);
  return [...toPlay, ...played].map((game) => ({
    home: game.home,
    away: game.away,
    stage: game.stage,
    ...tieScore(game),
  }));
}
