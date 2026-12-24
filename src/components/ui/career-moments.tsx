import { CLUBS, getLeague } from "@/game/data/leagues";
import type { CareerState } from "@/game/types";
import { SpecialMoment } from "./special-moment";
import { careerMoments, careerWeek } from "./special-moment-rules";
import { useSpecialMoment } from "./use-special-moment";

const names = {
  club: (id: string) => CLUBS[id]?.name ?? id,
  league: (id: string) => getLeague(id).name,
};

/** The wins, signings, promotions and titles of the career that is open. */
export default function CareerMoments({ career }: { career: CareerState }) {
  const story = `career:${career.world?.seed ?? career.managerName}`;
  const { moment, done } = useSpecialMoment(
    story,
    careerWeek(career),
    careerMoments(career, names),
  );
  return <SpecialMoment moment={moment} onDone={done} />;
}
