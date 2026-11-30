import { isDeepStrictEqual } from "node:util";
import { writeFile } from "node:fs/promises";
import {
  MatchSim,
  LIVE_MATCH_CLOCK_SCALE,
  MATCH_SIMULATION_STEP,
  MATCH_SIMULATION_TICK_LIMIT,
} from "../src/game/sim";
import { buildTeamSetup } from "../src/game/quickMatch";
import { createRapierBallAuthority } from "../src/game/rapier-ball-authority";

const cases = [
  { home: "fla", away: "pal", seed: "qa-v3-continue-01", weather: "clear" as const },
  { home: "fla", away: "pal", seed: "qa-v3-continue-02", weather: "rain" as const },
  { home: "liv", away: "ars", seed: "qa-v3-continue-03", weather: "clear" as const },
  { home: "liv", away: "ars", seed: "qa-v3-continue-04", weather: "rain" as const },
];
const report = {
  scope: "same runtime and backend, semantic comparison without raw Rapier world bytes",
  cases: [] as unknown[],
};

function semantic(sim: MatchSim) {
  const { physics, ...rest } = sim.checkpoint();
  if (!physics) return { ...rest, physics: null };
  const { world: _world, ...metadata } = physics;
  return { ...rest, physics: metadata };
}
for (const c of cases) {
  for (const backend of ["compat", "rapier"] as const) {
    const create = () =>
      new MatchSim(buildTeamSetup(c.home), buildTeamSetup(c.away), c.seed, {
        weather: c.weather,
        rulesRevision: 2,
        contactPhysicsRevision: 3,
      });
    const first = create();
    const replay = create();
    let resumed: MatchSim | undefined;
    try {
      if (backend === "rapier") {
        first.setBallPhysicsAuthority(await createRapierBallAuthority());
        replay.setBallPhysicsAuthority(await createRapierBallAuthority());
      }
      let tick = 0;
      const observations: Array<{
        minute: number;
        tick: number;
        match: boolean;
        restored: boolean | null;
      }> = [];
      const targets = [15, 30, 45, 60, 75, 90];
      while (!first.finished && tick < MATCH_SIMULATION_TICK_LIMIT) {
        first.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        replay.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        resumed?.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        tick++;
        if (!resumed && first.time >= 45 * 60) {
          resumed = create();
          const checkpoint = first.checkpoint();
          const authority = backend === "rapier" ? await createRapierBallAuthority() : undefined;
          try {
            resumed.restoreCheckpoint(checkpoint, authority);
          } catch (error) {
            authority?.dispose();
            throw error;
          }
        }
        if (targets.length && first.time >= targets[0]! * 60) {
          const reference = semantic(first);
          const equalReplay = isDeepStrictEqual(reference, semantic(replay));
          const equalRestored = resumed ? isDeepStrictEqual(reference, semantic(resumed)) : null;
          observations.push({
            minute: targets.shift()!,
            tick,
            match: equalReplay,
            restored: equalRestored,
          });
          if (!equalReplay || equalRestored === false)
            throw new Error(`semantic divergence at tick ${tick}`);
        }
        if (first.finished !== replay.finished || (resumed && first.finished !== resumed.finished))
          throw new Error(`finish divergence at tick ${tick}`);
      }
      const finished = first.finished && replay.finished && Boolean(resumed?.finished);
      const reference = semantic(first);
      const finalReplay = isDeepStrictEqual(reference, semantic(replay));
      const finalRestored = resumed ? isDeepStrictEqual(reference, semantic(resumed)) : false;
      const result = {
        ...c,
        backend,
        finished,
        tick,
        minute: Math.floor(first.time / 60),
        score: [first.stats.home.goals, first.stats.away.goals],
        observations,
        finalReplay,
        finalRestored,
      };
      report.cases.push(result);
      console.log(JSON.stringify(result));
      if (!finished || !finalReplay || !finalRestored)
        throw new Error("incomplete or divergent match");
    } finally {
      first.dispose();
      replay.dispose();
      resumed?.dispose();
    }
  }
}
if (process.argv[2]) await writeFile(process.argv[2], JSON.stringify(report, null, 2) + "\n");
