import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";

export function createPitchContactSampler() {
  let previousTime = -Infinity;
  let previousShots = 0;
  let previousFouls = 0;

  return (sim: Pick<SimView, "time" | "ball" | "stats">) => {
    const { time, ball, stats } = sim;
    const shots = stats.home.shots + stats.away.shots;
    const fouls = stats.home.fouls + stats.away.fouls;
    const elapsed = time - previousTime;
    const shot = shots - previousShots;
    const foul = fouls - previousFouls;
    previousTime = time;
    previousShots = shots;
    previousFouls = fouls;

    // A recovered or skipped frame may carry events from another part of the pitch.
    if (
      !Number.isFinite(elapsed) ||
      elapsed <= 0 ||
      elapsed > 3 ||
      shot < 0 ||
      foul < 0 ||
      shot + foul !== 1
    )
      return null;
    if (
      !Number.isFinite(ball.x) ||
      !Number.isFinite(ball.z) ||
      Math.abs(ball.x) >= FIELD_X - 0.75 ||
      Math.abs(ball.z) >= FIELD_Z - 0.75 ||
      !Number.isFinite(ball.height) ||
      ball.height > 0.32
    )
      return null;

    return { kind: shot === 1 ? "shot" : "foul", sequence: shot === 1 ? shots : fouls } as const;
  };
}
