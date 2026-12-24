import { describe, expect, it } from "vitest";

import { buildTeamSetup } from "./quickMatch";
import {
  LIVE_MATCH_CLOCK_SCALE,
  MATCH_SIMULATION_STEP,
  MATCH_SIMULATION_TICK_LIMIT,
  MatchSim,
} from "./sim";

describe("MatchSim stress", () => {
  it("finishes 200 seeded matches and reproduces each result inside the worker guard", () => {
    for (let index = 0; index < 200; index += 1) {
      const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), `stress-${index}`);
      try {
        let guard = 0;
        let frozenLooseSeconds = 0;
        let maxFrozenLooseSeconds = 0;
        while (!sim.finished && guard++ < MATCH_SIMULATION_TICK_LIMIT) {
          const beforeX = sim.ball.x;
          const beforeZ = sim.ball.z;
          const beforeHolder = sim.ball.holder;
          sim.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
          const motion = Math.hypot(sim.ball.x - beforeX, sim.ball.z - beforeZ);
          // intervalo, pausa da prorrogação e disputa param a bola de propósito
          if (sim.phase === "half" || sim.phase === "etBreak" || sim.phase === "shootout")
            frozenLooseSeconds = 0;
          else if (!sim.ball.holder && !beforeHolder && motion < 0.0001)
            frozenLooseSeconds += MATCH_SIMULATION_STEP;
          else frozenLooseSeconds = 0;
          if (frozenLooseSeconds > maxFrozenLooseSeconds)
            maxFrozenLooseSeconds = frozenLooseSeconds;
          if (frozenLooseSeconds >= 5.2) {
            expect(frozenLooseSeconds, `seed stress-${index}`).toBeLessThan(5.2);
          }
        }
        // The old 13 x 0.4s threshold expressed in seconds, independent of tick size.
        expect(maxFrozenLooseSeconds, `seed stress-${index}`).toBeLessThan(5.2);
        expect(sim.finished, `seed stress-${index}`).toBe(true);
        expect(guard, `seed stress-${index}`).toBeLessThanOrEqual(MATCH_SIMULATION_TICK_LIMIT);

        // Replay independently, with the same sequential authoritative step.
        // Distinct seeds finishing is not evidence that their results reproduce.
        const replay = new MatchSim(
          buildTeamSetup("fla"),
          buildTeamSetup("pal"),
          `stress-${index}`,
        );
        try {
          let replayGuard = 0;
          while (!replay.finished && replayGuard++ < MATCH_SIMULATION_TICK_LIMIT) {
            replay.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
          }
          expect(replay.finished, `replay stress-${index}`).toBe(true);
          expect(replayGuard, `replay steps stress-${index}`).toBe(guard);
          expect(replay.stats, `stats stress-${index}`).toEqual(sim.stats);
          expect(replay.scorers, `scorers stress-${index}`).toEqual(sim.scorers);
          expect(replay.shotMap, `shots stress-${index}`).toEqual(sim.shotMap);
          expect(replay.events, `events stress-${index}`).toEqual(sim.events);
        } finally {
          replay.dispose();
        }
      } finally {
        sim.dispose();
      }
    }
  }, 900_000);
});
