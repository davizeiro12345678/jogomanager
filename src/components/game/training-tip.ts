import type { CareerState, Position } from "@/game/types";
import { type Drill, DRILLS, drillDoneThisRound } from "@/game/training-drills";
import { weakestSector } from "./market/market-compare";

/** Below this average the match itself is at risk, and rest is worth more than practice. */
const TIRED_SQUAD = 72;
/** Trains every position at the highest price; it is never the answer to one weak sector. */
const SPECIALISTS = (pos: Position) =>
  DRILLS.filter((drill) => drill.targets[0] === pos && drill.targets.length < 4);

export interface DrillTip {
  drill: Drill;
  why: "tired" | "weak";
  /** The sector the drill helps, with the average level of its starters. */
  sector: Position;
  level: number;
}

const lightest = (drills: readonly Drill[]) =>
  drills.reduce<Drill | undefined>(
    (best, drill) => (best && best.fatigue <= drill.fatigue ? best : drill),
    undefined,
  );

/** The one drill to look at first, by the state of the squad. Reads the save, changes nothing. */
export function drillTip(career: CareerState, condition: number): DrillTip | null {
  if (drillDoneThisRound(career)) return null;
  const weakest = weakestSector(career);
  if (!weakest) return null;
  const tired = condition < TIRED_SQUAD;
  const drill = lightest(tired ? DRILLS : SPECIALISTS(weakest.pos));
  return drill
    ? { drill, why: tired ? "tired" : "weak", sector: weakest.pos, level: weakest.level }
    : null;
}
