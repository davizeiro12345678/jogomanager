import { CLUBS } from "./data/leagues";
import { overall } from "./player-career/engine";
import type { PlayerCareerState } from "./player-career/types";
import type { CareerState } from "./types";

type CoachCareerSource = Pick<
  CareerState,
  "clubId" | "managerName" | "season" | "round" | "sacked" | "manager"
>;

const clean = (value: string | undefined) => value?.trim() || null;

/** A presentation-only snapshot. It never reads storage or changes a save. */
export function summarizeCoachCareer(career: CoachCareerSource | null) {
  if (!career) return null;
  return {
    managerName: clean(career.manager?.name) ?? clean(career.managerName),
    club: CLUBS[career.clubId] ?? null,
    season: Math.max(1, career.season || 1),
    round: Math.max(1, career.round || 1),
    active: !career.sacked,
  };
}

/** A presentation-only snapshot for one of the durable player slots. */
export function summarizeAthleteCareer(athlete: PlayerCareerState | null) {
  if (!athlete) return null;
  return {
    athleteName: clean(athlete.nickname) ?? clean(athlete.name),
    club: CLUBS[athlete.clubId] ?? null,
    position: athlete.position,
    age: athlete.age,
    season: Math.max(1, athlete.season || 1),
    week: Math.max(1, athlete.week || 1),
    rating: overall(athlete),
    retired: athlete.retired,
  };
}

/** Uma recomendação por vez, derivada do save; nunca dispara gravações. */
export function nextAthleteDecision(athlete: PlayerCareerState) {
  if (athlete.retired) return { kind: "legacy", tab: "historico", n: 0 } as const;
  if (athlete.injury)
    return { kind: "injury", tab: "semana", n: athlete.injury.weeksLeft } as const;
  if (athlete.offers.length > 0)
    return { kind: "offers", tab: "contrato", n: athlete.offers.length } as const;
  if (athlete.energy < 40)
    return { kind: "energy", tab: "semana", n: Math.round(athlete.energy) } as const;
  return { kind: "week", tab: "semana", n: 0 } as const;
}
