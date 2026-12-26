import type { MatchRuntime } from "@/game/live-match";
import type { MatchEventLog } from "@/game/types";

/** Instantâneo do estado do jogo enviado ao HUD (~10x por segundo). */
export interface Snap {
  minute: number;
  clock: string;
  phase: string;
  hg: number;
  ag: number;
  hShots: number;
  aShots: number;
  hXg: number;
  aXg: number;
  hOn: number;
  aOn: number;
  hFouls: number;
  aFouls: number;
  hPass: number;
  aPass: number;
  hPassOk: number;
  aPassOk: number;
  hCorners: number;
  aCorners: number;
  hYellow: number;
  aYellow: number;
  hRed: number;
  aRed: number;
  poss: [number, number];
  /** `team` is the short name of the club it happened to, empty for the referee. */
  events: { type: MatchEventLog["type"]; text: string; minute: number; team: string }[];
  /** Every goal and dismissal so far. */
  landmarks: Snap["events"];
  finished: boolean;
  danger: number;
  shotPower: number;
  counter: boolean;
  attackSide: "home" | "away" | "neutral";
}

export function momentOf(sim: MatchRuntime, event: MatchEventLog): Snap["events"][number] {
  const { type, text, minute, side } = event;
  return { type, text, minute, team: side === "neutral" ? "" : sim[side].short };
}

export function snapshot(sim: MatchRuntime): Snap {
  const started = sim.stats.home.possessionTicks + sim.stats.away.possessionTicks > 30;
  const [ph, pa] = started ? sim.possessionPct() : ([50, 50] as [number, number]);
  const ball = sim.visualBall ?? sim.ball;
  const speed = Math.hypot(ball.vx, ball.vz);
  const goalDistance = Math.max(0, 52.5 - Math.abs(ball.x));
  const central = 1 - Math.min(1, Math.abs(ball.z) / 28);
  const approach = Math.max(0, Math.sign(ball.x) * ball.vx) / 25;
  const danger = Math.min(
    1,
    (1 - Math.min(1, goalDistance / 35)) * (0.5 + central * 0.35) + Math.min(1, approach) * 0.15,
  );
  const counter = speed > 15 && goalDistance > 20;
  const heightBoost = Math.min(0.25, Math.max(0, ball.height - 0.35) * 0.08);
  const shotPower = Math.min(
    1,
    Math.max(0, (speed - 9) / 22) * (0.65 + danger * 0.35) + heightBoost,
  );
  const attackSide =
    Math.abs(ball.x) > 12 ? (ball.x > 0 ? "home" : "away") : (sim.possession ?? "neutral");
  return {
    minute: sim.minute(),
    clock: sim.clock ?? `${sim.minute()}'`,
    phase: sim.phase ?? (sim.minute() <= 45 ? "first" : "second"),
    hg: sim.stats.home.goals,
    ag: sim.stats.away.goals,
    hShots: sim.stats.home.shots,
    aShots: sim.stats.away.shots,
    hXg: Math.round(sim.stats.home.xg * 100) / 100,
    aXg: Math.round(sim.stats.away.xg * 100) / 100,
    hOn: sim.stats.home.onTarget,
    aOn: sim.stats.away.onTarget,
    hFouls: sim.stats.home.fouls,
    aFouls: sim.stats.away.fouls,
    hPass: sim.stats.home.passes,
    aPass: sim.stats.away.passes,
    hPassOk: sim.stats.home.passesOk,
    aPassOk: sim.stats.away.passesOk,
    hCorners: sim.stats.home.corners,
    aCorners: sim.stats.away.corners,
    hYellow: sim.stats.home.yellow,
    aYellow: sim.stats.away.yellow,
    hRed: sim.stats.home.red,
    aRed: sim.stats.away.red,
    poss: [ph, pa],
    events: sim.events.slice(-14).map((event) => momentOf(sim, event)),
    landmarks: (sim.landmarks ?? []).map((event) => momentOf(sim, event)),
    finished: sim.finished,
    danger,
    shotPower,
    counter,
    attackSide,
  };
}
