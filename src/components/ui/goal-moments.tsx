import { SpecialMoment } from "./special-moment";
import type { Moment } from "./special-moment-rules";
import { useSpecialMoment } from "./use-special-moment";

/** The goals of the team being cheered for, in the match that is open. */
export default function GoalMoments({
  match,
  minute,
  goals,
  name,
}: {
  /** The same match always has the same name, also after a reload. */
  match: string;
  minute: number;
  /** Goals of that team so far. */
  goals: number;
  /** Who scored the last one, or the club when the match does not say. */
  name: string;
}) {
  const moments: Moment[] =
    goals > 0 ? [{ id: `goal:${goals}`, kind: "goal", values: { name, minute } }] : [];
  const { moment, done } = useSpecialMoment(`match:${match}`, minute, moments);
  return <SpecialMoment moment={moment} onDone={done} />;
}
