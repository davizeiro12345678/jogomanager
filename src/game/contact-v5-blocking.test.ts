import { expect, it, vi } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import { validExecutionContract } from "./match-execution-contract";
import { ReplayRecorder, ReplaySim } from "./replay";
import { decodeReplay, encodeReplay } from "./replay-codec";
import {
  LIVE_MATCH_CLOCK_SCALE,
  MATCH_SIMULATION_STEP,
  MATCH_SIMULATION_TICK_LIMIT,
  MatchSim,
} from "./sim";

function play(revision: 4 | 5) {
  const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "swept-block", {
    rulesRevision: 2,
    contactPhysicsRevision: revision,
  });
  for (const player of sim.players) {
    player.x = 25;
    player.z = player.side === "home" ? -15 : 15;
    player.vx = player.vz = 0;
  }
  const passer = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
  const receiver = sim.players.find((p) => p.side === "home" && p !== passer)!;
  sim.pass = { from: passer.id, to: receiver.id, fromX: -3, dir: 1, until: 2, side: "home" };
  sim.lastTouch = "home";
  const defenders = sim.players.filter((p) => p.side === "away" && p.pos !== "GK");
  const random = vi.spyOn(sim, "rnd").mockReturnValue(0);
  return { sim, defenders, random };
}

it.each([4, 5] as const)("replays v%s with its original contact height rule", (revision) => {
  const { sim, defenders } = play(revision);
  try {
    const defender = defenders[0]!;
    defender.x = 0.8;
    defender.z = 0;
    sim.ball = { x: 0.64, z: 0, vx: 38.4, vz: 0, height: 1.65, holder: null };

    const reachable = revision === 5;
    expect(sim.tryBlock(1 / 30, { x: -0.64, z: 0, height: 2.05 })).toBe(reachable);
    expect(defender.tackles).toBe(reachable ? 1 : 0);
    expect(sim.ball.x).toBeCloseTo(reachable ? -0.16 : 0.64, 8);
    expect(sim.ball.height).toBeCloseTo(reachable ? 1.9 : 1.65, 8);
  } finally {
    sim.dispose();
  }
});

it.each([4, 5] as const)("preserves the v%s defender order", (revision) => {
  const { sim, defenders } = play(revision);
  try {
    const [later, earlier] = defenders;
    later!.x = 1.3;
    earlier!.x = 0.85;
    later!.z = earlier!.z = 0;
    sim.ball = { x: 0.8, z: 0, vx: 42, vz: 0, height: 0.5, holder: null };

    expect(sim.tryBlock(1 / 30, { x: -0.6, z: 0, height: 0.5 })).toBe(true);
    expect(earlier!.tackles).toBe(revision === 5 ? 1 : 0);
    expect(later!.tackles).toBe(revision === 5 ? 0 : 1);
    expect(sim.ball.x).toBeCloseTo(revision === 5 ? -0.4 : 0.05, 8);
  } finally {
    sim.dispose();
  }
});

it("allows the next defender to block when the first one misses", () => {
  const { sim, defenders, random } = play(5);
  try {
    const [later, earlier] = defenders;
    later!.x = 1.3;
    earlier!.x = 0.85;
    later!.z = earlier!.z = 0;
    sim.ball = { x: 0.8, z: 0, vx: 42, vz: 0, height: 0.5, holder: null };
    random.mockReturnValueOnce(0.99);
    expect(sim.tryBlock(1 / 30, { x: -0.6, z: 0, height: 0.5 })).toBe(true);
    expect(later!.tackles).toBe(1);
    expect(earlier!.tackles).toBe(0);
  } finally {
    sim.dispose();
  }
});

it("uses no random draws when the ball is out of reach throughout the pass", () => {
  const { sim, defenders, random } = play(5);
  try {
    defenders[0]!.x = -1.15;
    defenders[0]!.z = 0;
    sim.ball = { x: 0.8, z: 0, vx: 42, vz: 0, height: 1.7, holder: null };
    expect(sim.tryBlock(1 / 30, { x: -0.6, z: 0, height: 2.24 })).toBe(false);
    expect(random).not.toHaveBeenCalled();
  } finally {
    sim.dispose();
  }
});

it("finishes a complete v5 match deterministically in rain", () => {
  const create = () =>
    new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "v5-full-rain", {
      rulesRevision: 2,
      contactPhysicsRevision: 5,
      weather: "rain",
    });
  const first = create();
  const second = create();
  const recorder = new ReplayRecorder(first);
  try {
    for (let tick = 0; !first.finished && tick < MATCH_SIMULATION_TICK_LIMIT; tick++) {
      first.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
      second.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
      if (tick % 120 === 0) recorder.sample();
    }
    recorder.sample();
    expect(first.finished).toBe(true);
    expect(second.finished).toBe(true);
    expect(first.minute()).toBeGreaterThanOrEqual(90);
    expect(validExecutionContract(first.executionContract())).toBe(true);
    expect(second.checkpoint()).toEqual(first.checkpoint());
    const recording = decodeReplay(encodeReplay(recorder.build("Blocking audit")));
    expect(recording.execution?.contactPhysicsRevision).toBe(5);
    const replay = new ReplaySim(recording);
    replay.seek(replay.duration);
    expect([replay.stats.home.goals, replay.stats.away.goals]).toEqual([
      first.stats.home.goals,
      first.stats.away.goals,
    ]);
  } finally {
    first.dispose();
    second.dispose();
  }
});
