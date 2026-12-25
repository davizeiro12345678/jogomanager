import { SpecialMoment } from "./special-moment";
import { goalMoments } from "./special-moment-rules";
import { useSpecialMoment } from "./use-special-moment";

/** The goals of the team being cheered for, in the match that is open. */
export default function GoalMoments({
  match,
  minute,
  finished,
  side,
  scorers,
  name,
}: {
  /** The same match always has the same name, also after a reload. */
  match: string;
  minute: number;
  finished: boolean;
  /** The side being cheered for. */
  side: "home" | "away";
  /** Every goal of the match, in order, as the match keeps them. */
  scorers: readonly { minute: number; side: "home" | "away" }[];
  /** The club, or whoever scored the last goal. */
  name: string;
}) {
  const goals = scorers.filter((goal) => goal.side === side);
  const { moment, done } = useSpecialMoment(
    `match:${match}`,
    minute,
    goalMoments({ goals, minute, finished, name }),
  );
  return <SpecialMoment moment={moment} onDone={done} />;
}
