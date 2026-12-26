import { describe, expect, it } from "vitest";

import { buildTeamSetup } from "./quickMatch";
import { MatchSim, type SimPlayer } from "./sim";

const ENGINES = [
  ["career", { rulesRevision: 2 }],
  ["quick match", { rulesRevision: 2, contactPhysicsRevision: 10 }],
] as const;

function match(options: { rulesRevision: 2; contactPhysicsRevision?: 2 | 10 }) {
  const home = buildTeamSetup("fla", "4-3-3", 2, 1, { cpu: false });
  const sim = new MatchSim(home, buildTeamSetup("pal"), "change-of-taker", options);
  for (let tick = 0; tick < 300; tick += 1) sim.step(1 / 30, 6);
  return sim;
}

function replace(sim: MatchSim, out: SimPlayer) {
  const fresh = sim.home.bench!.find(
    (player) => player.pos !== "GK" && !player.injuryWeeks && !player.suspended,
  )!;
  expect(sim.substitute("home", out.pid, fresh)).toBe(true);
  return fresh;
}

const untilTaken = (sim: MatchSim) => {
  for (let tick = 0; tick < 200 && sim.setPiece; tick += 1) sim.step(1 / 30, 6);
};

describe.each(ENGINES)("a change right before the kick (%s)", (_name, options) => {
  it("leaves the penalty to the player who comes on", () => {
    const sim = match(options);
    sim.setupPenalty("home");
    const fresh = replace(
      sim,
      sim.players.find((p) => p.id === sim.setPiece!.takerId)!,
    );
    const { shots, pens } = sim.stats.home;
    untilTaken(sim);
    expect(sim.stats.home.pens).toBe(pens + 1);
    expect(sim.stats.home.shots).toBe(shots + 1);
    expect(sim.players.find((p) => p.pid === fresh.id)!.shots).toBe(1);
  });

  it("leaves the free kick to the player who comes on", () => {
    const sim = match(options);
    sim.setupDirectFK("home", 32, 4);
    replace(
      sim,
      sim.players.find((p) => p.id === sim.setPiece!.takerId)!,
    );
    const { shots } = sim.stats.home;
    untilTaken(sim);
    expect(sim.stats.home.shots).toBe(shots + 1);
  });
});

it("keeps what revision 2 has always done, because friends' rooms are recorded with it", () => {
  const sim = match({ rulesRevision: 2, contactPhysicsRevision: 2 });
  sim.setupPenalty("home");
  const taker = sim.setPiece!.takerId;
  replace(
    sim,
    sim.players.find((p) => p.id === taker)!,
  );
  expect(sim.setPiece!.takerId).toBe(taker);
});

it("credits the goal of a player replaced with his shot in the air", () => {
  const sim = match({ rulesRevision: 2 });
  const striker = sim.players.find((p) => p.side === "home" && p.pos === "FW")!;
  sim.ball.holder = null;
  sim.pendingShot = {
    side: "home",
    shooter: striker.id,
    outcome: "goal",
    fromX: 40,
    fromZ: 0,
    targetZ: 0,
    xg: 0.3,
    bigChance: true,
    bodyPart: "foot",
  };
  replace(sim, striker);
  Object.assign(sim.ball, { x: 51.5, z: 0, height: 0.5 });
  expect(sim.resolveShot({ x: 49, z: 0, height: 0.5 })).toBe(true);

  expect(sim.scorers.at(-1)).toMatchObject({ side: "home", name: striker.name });
  expect(sim.events.at(-1)?.text).toContain(`GOL! ${striker.name} marca`);
  expect(sim.playerRatings().find((r) => r.pid === striker.pid)?.goals).toBe(1);
});
