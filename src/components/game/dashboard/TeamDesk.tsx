import type { CareerState } from "@/game/types";

import SeasonRaceCard from "./SeasonRaceCard";
import { TacticsBoard } from "./TacticsBoard";
import "./team-desk.css";

/** The interactive part of the dashboard; loaded when it is about to be seen. */
export default function TeamDesk({ career }: { career: CareerState }) {
  return (
    <>
      <TacticsBoard career={career} />
      <SeasonRaceCard career={career} linked />
    </>
  );
}
