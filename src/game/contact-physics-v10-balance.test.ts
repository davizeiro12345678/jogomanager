import { expect, it } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import { createRapierBallAuthority } from "./rapier-ball-authority";
import {
  FIELD_X,
  FIELD_Z,
  LIVE_MATCH_CLOCK_SCALE,
  MATCH_SIMULATION_STEP,
  MATCH_SIMULATION_TICK_LIMIT,
  MatchSim,
} from "./sim";

const MATCHES = 16;

/** The Quick Match the browser plays: live clock, Rapier ball, tactical CPU side. */
async function quickMatch(seed: string) {
  const sim = new MatchSim(
    buildTeamSetup("fla"),
    buildTeamSetup("pal", "4-4-2", 2, 1, { tacticalAiRevision: 4 }),
    seed,
    { rulesRevision: 2, contactPhysicsRevision: 10 },
  );
  sim.setBallPhysicsAuthority(await createRapierBallAuthority({ contactPhysicsRevision: 10 }));
  return sim;
}

it("keeps revision 10 inside the realism range over full live matches", async () => {
  const total = { goals: 0, inNet: 0, posts: 0, passes: 0, passesOk: 0, shots: 0 };
  for (let index = 0; index < MATCHES; index += 1) {
    const seed = `v10-balance-${index}`;
    const sim = await quickMatch(seed);
    try {
      let goals = 0;
      let reachedNet = true;
      let still = 0;
      let lastEvent = 0;
      let ticks = 0;
      while (!sim.finished && ticks < MATCH_SIMULATION_TICK_LIMIT) {
        const { x, z, holder } = sim.ball;
        sim.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        ticks += 1;
        const ball = sim.ball;
        if (
          ![ball.x, ball.z, ball.vx, ball.vz, ball.height, sim.ballVy, sim.ballSpin].every(
            Number.isFinite,
          ) ||
          Math.abs(ball.x) > FIELD_X + 2 ||
          Math.abs(ball.z) > FIELD_Z + 2 ||
          ball.height < 0.1
        )
          throw new Error(`${seed} tick ${ticks}: invalid ball`);
        const scored = sim.stats.home.goals + sim.stats.away.goals;
        if (scored > goals) reachedNet = false;
        goals = scored;
        if (!reachedNet && Math.abs(ball.x) >= 54.2) {
          reachedNet = true;
          total.inNet += 1;
        }
        const loose = !holder && !ball.holder && sim.phase !== "half" && Math.abs(ball.x) < 52.6;
        still = loose && Math.hypot(ball.x - x, ball.z - z) < 1e-4 ? still + 1 : 0;
        if (still * MATCH_SIMULATION_STEP >= 5.2) throw new Error(`${seed}: frozen loose ball`);
        const added = sim.lastEventId - lastEvent;
        if (added > 0)
          total.posts += sim.events.slice(-added).filter((event) => event.type === "post").length;
        lastEvent = sim.lastEventId;
      }
      expect(sim.finished, seed).toBe(true);
      total.goals += goals;
      for (const side of ["home", "away"] as const) {
        total.shots += sim.stats[side].shots;
        total.passes += sim.stats[side].passes;
        total.passesOk += sim.stats[side].passesOk;
      }
    } finally {
      sim.dispose();
    }
  }
  const goals = total.goals / MATCHES;
  expect(goals).toBeGreaterThan(1.4);
  expect(goals).toBeLessThan(4);
  expect(total.shots / MATCHES).toBeGreaterThan(12);
  expect(total.shots / MATCHES).toBeLessThan(28);
  expect(total.inNet / total.goals).toBeGreaterThanOrEqual(0.95);
  expect(total.posts).toBeGreaterThan(0);
  expect(total.posts / MATCHES).toBeLessThan(1.2);
  expect(total.passesOk / total.passes).toBeGreaterThanOrEqual(0.52);
}, 240_000);

it("replays a revision 10 live match exactly", async () => {
  const played = await quickMatch("v10-replay");
  const replayed = await quickMatch("v10-replay");
  try {
    for (const sim of [played, replayed])
      for (let tick = 0; !sim.finished && tick < MATCH_SIMULATION_TICK_LIMIT; tick += 1)
        sim.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
    expect(played.finished).toBe(true);
    expect(replayed.checkpoint()).toEqual(played.checkpoint());
  } finally {
    played.dispose();
    replayed.dispose();
  }
}, 60_000);
