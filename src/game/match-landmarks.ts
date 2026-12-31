import { eventPlayer } from "./event-player";
import { unreadMatchEvents } from "./match-event-cursor";
import type { Scorer, Side } from "./sim-contracts";
import type { MatchEventLog } from "./types";

/**
 * A goal or a dismissal. The event log keeps its last 80 lines, and a match can
 * pass that early in the second half; these stay until the end.
 */
export interface Landmark extends MatchEventLog {
  /** Its place among the events of the match; 0 when nobody read it in time. */
  seq: number;
}

const OWN_GOAL = "Gol contra";

/** The sentence of a goal, from the name the scorers list keeps. */
export const goalSentence = (scorer: string, team: string) =>
  scorer === OWN_GOAL
    ? `GOL CONTRA! O ${team} é beneficiado pelo desvio da defesa.`
    : `GOL! ${scorer || "O atacante"} marca para o ${team}!`;

const isGoal = ({ type }: MatchEventLog) => type === "goal";

/** The list with what the log brought since `cursor`; the same list when it brought nothing. */
export function readLandmarks(
  kept: readonly Landmark[],
  log: readonly MatchEventLog[],
  sequence: number,
  cursor: number,
): readonly Landmark[] {
  const unread = unreadMatchEvents(log, sequence, cursor);
  const first = sequence - unread.length + 1;
  const fresh = unread.flatMap((event, index) =>
    isGoal(event) || event.type === "red" ? [{ ...event, seq: first + index }] : [],
  );
  return fresh.length ? [...kept, ...fresh] : kept;
}

/** A skip drops lines no screen has read. The final result still knows every goal. */
export function completeLandmarks(
  kept: readonly Landmark[],
  scorers: readonly Scorer[],
  team: (side: Side) => string,
): readonly Landmark[] {
  const goals = kept.filter(isGoal);
  let next = 0;
  const missing = scorers.flatMap(({ minute, side, name }): Landmark[] => {
    const read = goals[next];
    if (read?.minute === minute && read.side === side) {
      next += 1;
      return [];
    }
    return [{ type: "goal", minute, side, text: goalSentence(name, team(side)), seq: 0 }];
  });
  return missing.length ? [...kept, ...missing].sort((a, b) => a.minute - b.minute) : kept;
}

/** The goals as the match itself lists them, while only its events have arrived. */
export const scorersOf = (landmarks: readonly Landmark[]): Scorer[] =>
  landmarks.filter(isGoal).map((goal) => ({
    minute: goal.minute,
    side: goal.side === "away" ? "away" : "home",
    name: goal.text.startsWith("GOL CONTRA!") ? OWN_GOAL : (eventPlayer(goal) ?? ""),
  }));

/** The whole story for the report: the landmarks the log has dropped, then the log. */
export const fullMatchLog = (
  landmarks: readonly Landmark[],
  log: readonly MatchEventLog[],
  sequence: number,
): readonly MatchEventLog[] => [
  ...landmarks.filter(({ seq }) => seq <= sequence - log.length),
  ...log,
];
