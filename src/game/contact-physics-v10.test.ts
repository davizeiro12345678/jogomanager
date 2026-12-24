import { describe, expect, it } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import {
  advanceFreeBall,
  type BallFlight,
  confineBallToNet,
  goalMouthCrossing,
  planGroundPassLaunch,
  planLaunch,
  savePlaneContact,
  sweptGoalFrameContact,
} from "./match-physics-extras";
import { createRapierBallAuthority } from "./rapier-ball-authority";
import { MATCH_SIMULATION_STEP, MATCH_SIMULATION_TICK_LIMIT, MatchSim } from "./sim";
import type { WeatherKind } from "./sim-rules";

const ENGINES = ["compat", "rapier"] as const;
type Engine = (typeof ENGINES)[number];
const CALM = { x: 0, z: 0 };

const flight = (values: Partial<BallFlight>): BallFlight => ({
  x: 0,
  z: 0,
  height: 0.12,
  vx: 0,
  vy: 0,
  vz: 0,
  spin: 0,
  ...values,
});

/** Run one free ball through either engine and hand back every tick. */
async function fly(
  engine: Engine,
  start: Partial<BallFlight>,
  seconds: number,
  weather: WeatherKind = "clear",
  wind = CALM,
): Promise<BallFlight[]> {
  const path: BallFlight[] = [];
  const ticks = Math.round(seconds / MATCH_SIMULATION_STEP);
  if (engine === "compat") {
    const ball = flight(start);
    for (let tick = 0; tick < ticks; tick += 1) {
      advanceFreeBall(ball, MATCH_SIMULATION_STEP, weather, wind.x, wind.z);
      path.push({ ...ball });
    }
    return path;
  }
  const authority = await createRapierBallAuthority({ contactPhysicsRevision: 10 });
  try {
    const ball = { ...flight(start), holder: null };
    authority.setCondition(weather, wind);
    authority.reset(ball);
    for (let tick = 0; tick < ticks; tick += 1) {
      authority.step(MATCH_SIMULATION_STEP, ball, null);
      path.push({ ...ball });
    }
    return path;
  } finally {
    authority.dispose();
  }
}

async function match(engine: Engine, seed: string, weather: WeatherKind = "clear") {
  const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), seed, {
    rulesRevision: 2,
    contactPhysicsRevision: 10,
    weather,
  });
  if (engine === "rapier")
    sim.setBallPhysicsAuthority(await createRapierBallAuthority({ contactPhysicsRevision: 10 }));
  return sim;
}

/** Put a live shot in flight with the outfield out of the way. */
function strike(
  sim: MatchSim,
  start: Partial<BallFlight>,
  outcome: "goal" | "saved" | "off" = "goal",
) {
  const ball = flight(start);
  for (const p of sim.players) {
    p.x = p.side === "home" ? -20 : -30;
    p.z = p.pos === "GK" ? -30 : 25;
    p.vx = p.vz = 0;
  }
  const shooter = sim.players.find((p) => p.side === "home" && p.pos === "FW")!;
  Object.assign(sim.ball, {
    x: ball.x,
    z: ball.z,
    height: ball.height,
    vx: ball.vx,
    vz: ball.vz,
    holder: null,
  });
  sim.ballVy = ball.vy;
  sim.ballSpin = ball.spin;
  sim.lastTouch = "home";
  sim.pass = null;
  sim.pendingShot = {
    side: "home",
    shooter: shooter.id,
    outcome,
    fromX: ball.x,
    fromZ: ball.z,
    targetZ: 0,
    xg: 0.2,
    bigChance: false,
    bodyPart: "foot",
  };
  sim.synchronizeBallPhysics();
  return shooter;
}

/** Let the dead ball be taken and follow it until the shot is settled. */
function takeSetPiece(sim: MatchSim) {
  for (let tick = 0; tick < 120 && sim.setPiece; tick += 1) sim.step(MATCH_SIMULATION_STEP, 1);
  for (let tick = 0; tick < 300 && sim.pendingShot; tick += 1) sim.step(MATCH_SIMULATION_STEP, 1);
}

const events = (sim: MatchSim, type: string) => sim.events.filter((e) => e.type === type).length;

describe("revision 10 ball model", () => {
  it("curves the same shot by the same amount in both engines", async () => {
    const drift: number[] = [];
    for (const engine of ENGINES)
      drift.push((await fly(engine, { height: 1, vx: 25, vy: 6, spin: 5 }, 1)).at(-1)!.z);
    expect(drift[0]).toBeGreaterThan(1.6);
    expect(drift[0]).toBeLessThan(2);
    expect(Math.abs(drift[0]! - drift[1]!)).toBeLessThan(0.05);
  });

  it("lets a crosswind move a lofted ball by the same amount in both engines", async () => {
    const drift: number[] = [];
    for (const engine of ENGINES) {
      const path = await fly(engine, { height: 0.3, vx: 20, vy: 10 }, 2.6, "clear", {
        x: 0,
        z: 2.2,
      });
      drift.push(path.find((ball, tick) => tick > 5 && ball.height < 0.2)?.z ?? path.at(-1)!.z);
    }
    expect(drift[0]).toBeGreaterThan(3.5);
    expect(drift[0]).toBeLessThan(6.5);
    expect(Math.abs(drift[0]! - drift[1]!)).toBeLessThan(0.3);
  });

  it("brings a ground ball to rest, sooner on dry heat than on wet grass", async () => {
    for (const engine of ENGINES) {
      const run = async (weather: WeatherKind) => {
        const path = await fly(engine, { vx: 10 }, 9, weather);
        expect(path.at(-1)!.vx).toBe(0);
        return path.at(-1)!.x;
      };
      const clear = await run("clear");
      expect(clear).toBeGreaterThan(20);
      expect(clear).toBeLessThan(25);
      expect(await run("rain")).toBeGreaterThan(clear + 2);
      expect(await run("heat")).toBeLessThan(clear - 1.5);
    }
  });

  it("rebounds a dropped ball to a third of its height and lets spin bite", async () => {
    for (const engine of ENGINES) {
      const drop = await fly(engine, { height: 2 }, 1.4);
      const landed = drop.findIndex((ball) => ball.vy > 0);
      const rebound = Math.max(...drop.slice(landed).map((ball) => ball.height));
      expect(rebound).toBeGreaterThan(0.55);
      expect(rebound).toBeLessThan(0.85);
      const straight = (await fly(engine, { height: 1, vx: 8 }, 1)).at(-1)!.z;
      const spun = (await fly(engine, { height: 1, vx: 8, spin: 8 }, 1)).at(-1)!.z;
      expect(Math.abs(straight)).toBeLessThan(0.01);
      expect(spun).toBeGreaterThan(0.6);
    }
  });

  it("aims a curling shot at the chosen point on the line", () => {
    const start = flight({ x: 30, z: -8, height: 0.25, vx: 25, vy: 4, vz: 4, spin: 6 });
    const target = { x: 52.5, z: 2.9, height: 1.7 };
    const launch = planLaunch(start, target, 0.6, -1.1)!;
    expect(Math.hypot(launch.vx, launch.vz)).toBeCloseTo(Math.hypot(25, 4), 6);
    const ball = { ...start, ...launch };
    let before = { ...ball };
    while (ball.x < 52.5) {
      before = { ...ball };
      advanceFreeBall(ball, 1 / 139, "clear", 0.6, -1.1);
    }
    const k = (52.5 - before.x) / (ball.x - before.x);
    expect(before.z + (ball.z - before.z) * k).toBeCloseTo(2.9, 1);
    expect(before.height + (ball.height - before.height) * k).toBeCloseTo(1.7, 1);
    expect(planLaunch(flight({ x: 52.2, z: 2.6, vx: 20 }), target, 0, 0)).toBeNull();
  });

  it("delivers a ground pass with pace left in both engines", async () => {
    const plan = planGroundPassLaunch(15, "clear");
    expect(plan.reachable).toBe(true);
    for (const engine of ENGINES) {
      const path = await fly(engine, { vx: plan.power }, 3);
      const arrival = path.find((ball) => ball.x >= 15)!;
      expect(arrival.vx).toBeGreaterThan(11.6);
      expect(arrival.vx).toBeLessThan(12.8);
    }
  });
});

describe("revision 10 long passes", () => {
  it("drops a lofted ball on its target through drag, wind and curl", () => {
    for (let index = 0; index < 60; index += 1) {
      const angle = index * 0.7;
      const distance = 14 + (index % 12) * 3;
      const target = {
        x: Math.cos(angle) * distance * 0.9,
        z: Math.sin(angle) * distance * 0.6,
        height: 0.6,
      };
      const reach = Math.hypot(target.x, target.z);
      const wind = { x: ((index % 5) - 2) * 0.9, z: ((index % 3) - 1) * 1.4 };
      const power = Math.min(31, 10 + reach * 0.8);
      const start = flight({
        height: 0.35,
        vx: power,
        vy: (4.905 * reach) / power,
        spin: ((index % 7) - 3) * 0.8,
      });
      const launch = planLaunch(start, target, wind.x, wind.z)!;
      expect(launch, `pass ${index}`).not.toBeNull();
      const ball = { ...start, vx: launch.vx, vy: launch.vy, vz: launch.vz };
      let closest = Infinity;
      while (ball.vy > 0 || ball.height > 0.3) {
        advanceFreeBall(ball, 1 / 139, "clear", wind.x, wind.z);
        closest = Math.min(
          closest,
          Math.hypot(ball.x - target.x, ball.z - target.z, ball.height - target.height),
        );
      }
      expect(closest, `pass ${index}`).toBeLessThan(0.35);
    }
    expect(planLaunch(flight({ vx: 2 }), { x: 9, z: 1, height: 0.6 }, 0, 0)).toBeNull();
  });

  it.each(ENGINES)(
    "aims the lofted passes of a real match at the receiver's run (%s)",
    async (engine) => {
      const misses: number[] = [];
      for (let index = 0; index < 3; index += 1) {
        const sim = await match(engine, `loft-${index}`);
        try {
          let seen = sim.pass;
          while (!sim.finished) {
            sim.step(MATCH_SIMULATION_STEP, 6);
            const pass = sim.pass;
            if (!pass || pass === seen) continue;
            seen = pass;
            const receiver = sim.players.find((player) => player.id === pass.to);
            if (!receiver || sim.ball.holder || sim.ballVy < 2) continue;
            // Let the ball fall alone and see how far it lands from the run.
            const ball = flight({
              x: sim.ball.x,
              z: sim.ball.z,
              height: sim.ball.height,
              vx: sim.ball.vx,
              vy: sim.ballVy,
              vz: sim.ball.vz,
              spin: sim.ballSpin,
            });
            let time = 0;
            while (ball.vy > 0 || ball.height > 0.6) {
              advanceFreeBall(ball, 1 / 139, "clear", sim.wind.x, sim.wind.z);
              time += 1 / 139;
            }
            misses.push(
              Math.hypot(
                ball.x - (receiver.x + receiver.vx * time * 0.8),
                ball.z - (receiver.z + receiver.vz * time * 0.8),
              ),
            );
          }
        } finally {
          sim.dispose();
        }
      }
      misses.sort((a, b) => a - b);
      expect(misses.length).toBeGreaterThan(60);
      // About 0.1 m in the median; without the planner it was 5.5 m.
      expect(misses[misses.length >> 1]!).toBeLessThan(0.5);
    },
  );
});

describe("revision 10 set pieces and bookkeeping", () => {
  it.each(ENGINES)("lets a penalty be taken, scored, saved and missed (%s)", async (engine) => {
    const result = { goal: 0, saved: 0, off: 0 };
    for (let index = 0; index < 60; index += 1) {
      const sim = await match(engine, `penalty-${index}`);
      try {
        for (let tick = 0; tick < 30; tick += 1) sim.step(MATCH_SIMULATION_STEP, 1);
        sim.setupPenalty("home");
        const taker = sim.players.find((p) => p.id === sim.setPiece!.takerId)!;
        const keeper = sim.goalkeeper("away")!;
        const goals = sim.stats.home.goals;
        for (let tick = 0; tick < 60; tick += 1) sim.step(MATCH_SIMULATION_STEP, 1);
        // Nobody walks off with the ball or leaves his place before the kick.
        expect(sim.ball).toMatchObject({ holder: null, x: 41.5, z: 0 });
        expect(keeper.x).toBeCloseTo(51.7, 1);
        takeSetPiece(sim);
        const shot = sim.shotMap.at(-1)!;
        expect(sim.shotMap.filter((entry) => entry.xg === shot.xg)).toHaveLength(1);
        result[shot.result] += 1;
        const scored = shot.result === "goal" ? 1 : 0;
        expect([taker.pensScored, taker.pensMissed]).toEqual([scored, 1 - scored]);
        expect(sim.stats.home.goals - goals).toBe(scored);
      } finally {
        sim.dispose();
      }
    }
    // Real football converts about three in four.
    expect(result.goal).toBeGreaterThanOrEqual(36);
    expect(result.goal).toBeLessThanOrEqual(54);
    expect(result.saved).toBeGreaterThan(0);
  });

  it("lifts direct free kicks over the wall and lets some go in", async () => {
    let shots = 0;
    let goals = 0;
    for (let index = 0; index < 150; index += 1) {
      const sim = await match("compat", `free-kick-${index}`);
      try {
        for (let tick = 0; tick < 30; tick += 1) sim.step(MATCH_SIMULATION_STEP, 1);
        sim.setupDirectFK("home", 30, 4);
        for (let tick = 0; tick < 120 && sim.setPiece; tick += 1)
          sim.step(MATCH_SIMULATION_STEP, 1);
        const { x, z } = sim.ball;
        if (!sim.pendingShot) {
          // "Explode na barreira": the ball has to get there first.
          for (let tick = 0; tick < 21; tick += 1) sim.step(MATCH_SIMULATION_STEP, 1);
          expect(sim.ball.holder).toBeNull();
          expect(Math.hypot(sim.ball.x - x, sim.ball.z - z)).toBeGreaterThan(6);
          continue;
        }
        shots += 1;
        while (sim.pendingShot && Math.hypot(sim.ball.x - x, sim.ball.z - z) < 9)
          sim.step(MATCH_SIMULATION_STEP, 1);
        expect(sim.pendingShot?.loose, "blocked by the wall").toBeUndefined();
        expect(sim.ball.height).toBeGreaterThan(2.3);
        takeSetPiece(sim);
        goals += sim.stats.home.goals;
      } finally {
        sim.dispose();
      }
    }
    expect(shots).toBeGreaterThan(60);
    expect(goals).toBeGreaterThan(0);
  });

  it("leaves a missed shootout kick outside the goal", () => {
    let wide = 0;
    for (let index = 0; index < 40; index += 1) {
      const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), `shootout-${index}`, {
        knockout: true,
        rulesRevision: 2,
        contactPhysicsRevision: 10,
      });
      try {
        sim.phase = "shootout";
        Reflect.set(sim, "shootoutTurn", "home");
        Reflect.get(sim, "setupShootoutKick").call(sim);
        let kicks = 0;
        let crossed: number | null = null;
        while (!sim.finished) {
          sim.step(MATCH_SIMULATION_STEP, 1);
          if (sim.shootout.length !== kicks) crossed = null;
          kicks = sim.shootout.length;
          const { x, z } = sim.ball;
          if (x < 52.62 || kicks === 0) continue;
          if (sim.shootout.at(-1)!.scored) {
            expect(Math.abs(z)).toBeLessThan(3.66);
            continue;
          }
          if (crossed === null) wide += 1;
          else expect(Math.abs(z)).toBeGreaterThanOrEqual(Math.abs(crossed) - 0.1);
          crossed = z;
        }
      } finally {
        sim.dispose();
      }
    }
    expect(wide).toBeGreaterThan(3);
  });

  it("credits a striker who was replaced while his shot was in the air", async () => {
    const sim = await match("compat", "late-substitution");
    try {
      const shooter = strike(sim, { x: 44, height: 0.4, vx: 24, vy: 2 });
      sim.step(MATCH_SIMULATION_STEP, 1);
      sim.players = sim.players.filter((p) => p !== shooter);
      sim.subsOut.push(shooter);
      while (sim.pendingShot) sim.step(MATCH_SIMULATION_STEP, 1);
      expect(sim.scorers).toMatchObject([{ side: "home", name: shooter.name }]);
      expect(shooter.goals).toBe(1);
      expect(sim.shotMap).toMatchObject([{ result: "goal", name: shooter.name }]);
    } finally {
      sim.dispose();
    }
  });

  it("books an own goal without inventing a shot on target", async () => {
    const sim = await match("compat", "own-goal");
    try {
      strike(sim, { x: 48, height: 0.2, vx: 14 });
      sim.pendingShot = null;
      sim.lastTouch = "away";
      while (!sim.stats.home.goals) sim.step(MATCH_SIMULATION_STEP, 1);
      expect(sim.scorers).toMatchObject([{ side: "home", name: "Gol contra" }]);
      expect(sim.stats.home).toMatchObject({ goals: 1, shots: 0, onTarget: 0 });
      expect(sim.shotMap).toHaveLength(0);
    } finally {
      sim.dispose();
    }
  });
});

describe("revision 10 goal geometry", () => {
  it("rebounds and reports the frame identically in both engines", async () => {
    let hits = 0;
    for (let index = 0; index < 400; index += 1) {
      const start = {
        x: 50,
        z: 3.66 + ((index % 20) - 10) * 0.03,
        height: index % 2 ? 1 : 2.44 + ((index % 14) - 7) * 0.04,
        vx: 14 + (index % 23),
        vz: ((index % 9) - 4) * 0.3,
        vy: 0.6,
        spin: (index % 5) - 2,
      };
      if (index % 2 === 0) start.z = (index % 60) / 20 - 1.5;
      const [compat, rapier] = [await fly("compat", start, 0.3), await fly("rapier", start, 0.3)];
      expect(
        rapier.map(({ x, z, height, vx, vy, vz, spin }) => ({ x, z, height, vx, vy, vz, spin })),
      ).toEqual(compat);
      if (compat.some((ball) => ball.vx < 0)) hits += 1;
    }
    expect(hits).toBeGreaterThan(40);
  });

  it("finds the line, the keeper's plane and the frame on a ball segment", () => {
    const at = (x: number, z = 0, height = 1) => ({ x, z, height });
    expect(goalMouthCrossing(at(52), at(52.61))).toBeNull();
    expect(goalMouthCrossing(at(52), at(53))?.end).toBe(1);
    expect(goalMouthCrossing(at(-52), at(-53))?.end).toBe(-1);
    expect(goalMouthCrossing(at(52.7), at(53))).toBeNull();
    expect(goalMouthCrossing(at(52, 3.8), at(53, 3.8))).toBeNull();
    expect(goalMouthCrossing(at(52, 0, 2.6), at(53, 0, 2.6))).toBeNull();
    expect(savePlaneContact(at(50), at(50.8), 1)).toBeNull();
    expect(savePlaneContact(at(50, 0), at(52, 2), 1)).toMatchObject({
      x: 50.9,
      z: expect.closeTo(0.9, 9),
    });
    expect(savePlaneContact(at(51.5, 1), at(52, 2), 1)).toMatchObject({ x: 51.5, z: 1 });
    expect(sweptGoalFrameContact(51, 1, 3.66, 53, 1, 3.66)).toMatchObject({ part: "post" });
    expect(sweptGoalFrameContact(51, 2.44, 0, 53, 2.44, 0)).toMatchObject({ part: "bar" });
    expect(sweptGoalFrameContact(51, 1, 3.4, 53, 1, 3.4)).toBeNull();
    // Moving away from the post is not a second hit.
    expect(sweptGoalFrameContact(52.35, 1, 3.66, 51, 1, 3.66)).toBeNull();
  });

  it("catches a scored ball at the back of the net and never lets it out", () => {
    const ball = flight({ x: 55, z: 4, height: 2.6, vx: 20, vz: 6, vy: 3 });
    confineBallToNet(ball, 1);
    expect(ball.x).toBeCloseTo(54.26, 6);
    expect(ball.vx).toBeLessThan(0);
    expect(Math.abs(ball.z)).toBeLessThanOrEqual(3.56);
    expect(ball.height).toBeLessThanOrEqual(2.34);
    const escaping = flight({ x: 52, vx: -5 });
    confineBallToNet(escaping, 1);
    expect(escaping).toMatchObject({ x: 52.62, vx: 0 });
  });

  it.each(ENGINES)("awards the goal only once the whole ball is over (%s)", async (engine) => {
    const sim = await match(engine, "goal-line");
    try {
      strike(sim, { x: 46, height: 0.4, vx: 24, vy: 2 });
      let previous = sim.ball.x;
      while (!sim.stats.home.goals && sim.ball.x > 40) {
        previous = sim.ball.x;
        sim.step(MATCH_SIMULATION_STEP, 1);
      }
      expect(sim.stats.home.goals).toBe(1);
      expect(previous).toBeLessThan(52.62);
      expect(sim.ball.x).toBeGreaterThanOrEqual(52.62);
      expect(sim.shotMap).toHaveLength(1);
      // The ball meets the net, stays there, and only then is kicked off.
      let deepest = 0;
      let ticks = 0;
      while (sim.ball.holder === null && ticks < 200) {
        deepest = Math.max(deepest, sim.ball.x);
        expect(sim.ball.x).toBeGreaterThan(52.6);
        sim.step(MATCH_SIMULATION_STEP, 1);
        ticks += 1;
      }
      expect(deepest).toBeGreaterThan(54.2);
      expect(ticks * MATCH_SIMULATION_STEP).toBeCloseTo(3, 0);
      expect(Math.abs(sim.ball.x)).toBeLessThan(2);
      expect(sim.stats.home.goals).toBe(1);
    } finally {
      sim.dispose();
    }
  });

  it("lines both teams up in their own halves for the kickoff after a goal", async () => {
    const sim = await match("compat", "kickoff-law");
    try {
      strike(sim, { x: 46, height: 0.4, vx: 24, vy: 2 });
      for (const p of sim.players) if (p.pos !== "GK") p.x = 30;
      while (sim.ball.holder === null) sim.step(MATCH_SIMULATION_STEP, 1);
      expect(sim.possession).toBe("away");
      for (const p of sim.players) {
        expect(p.x * sim.attackDir(p.side), p.id).toBeLessThan(0);
        if (p.side === "home") expect(Math.hypot(p.x, p.z), p.id).toBeGreaterThanOrEqual(9.15);
      }
    } finally {
      sim.dispose();
    }
  });

  it.each(ENGINES)("turns a real post into one event and one shot (%s)", async (engine) => {
    for (const [z, height] of [
      [3.6, 0.8],
      [3.7, 0.8],
      [0.5, 2.44],
    ] as const) {
      const sim = await match(engine, "woodwork");
      try {
        strike(sim, { x: 48, z, height, vx: 26, vy: 0.7 });
        for (let tick = 0; tick < 12 && !events(sim, "post"); tick += 1)
          sim.step(MATCH_SIMULATION_STEP, 1);
        expect(events(sim, "post")).toBe(1);
        const part = height > 2 ? "bar" : "post";
        expect(sim.events.find((event) => event.type === "post")!.contact).toMatchObject({ part });
        const speed = Math.hypot(sim.ball.vx, sim.ball.vz, sim.ballVy);
        expect(speed).toBeLessThan(24);
        for (let tick = 0; tick < 900 && sim.pendingShot; tick += 1)
          sim.step(MATCH_SIMULATION_STEP, 1);
        expect(events(sim, "post")).toBe(1);
        expect(sim.shotMap.filter((shot) => shot.xg === 0.2)).toHaveLength(1);
      } finally {
        sim.dispose();
      }
    }
  });

  it.each(ENGINES)("does not call the woodwork when nothing was touched (%s)", async (engine) => {
    const sim = await match(engine, "near-miss");
    try {
      strike(sim, { x: 48, z: 3.95, height: 0.8, vx: 26, vy: 0.7 }, "off");
      expect(events(sim, "shot")).toBe(0);
      while (sim.pendingShot) sim.step(MATCH_SIMULATION_STEP, 1);
      expect(events(sim, "post")).toBe(0);
      expect(events(sim, "shot")).toBe(1);
      expect(sim.shotMap).toMatchObject([{ result: "off" }]);
    } finally {
      sim.dispose();
    }
  });

  it.each(ENGINES)("parries from the gloves, in front of the line (%s)", async (engine) => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const sim = await match(engine, `parry-${attempt}`);
      try {
        strike(sim, { x: 44, height: 0.6, vx: 27, vy: 2 }, "saved");
        const keeper = sim.goalkeeper("away")!;
        keeper.x = 51.4;
        keeper.z = 0;
        while (sim.pendingShot) sim.step(MATCH_SIMULATION_STEP, 1);
        expect(sim.stats.home.goals).toBe(0);
        expect(sim.shotMap).toMatchObject([{ result: "saved" }]);
        expect(sim.ball.x).toBeLessThan(52);
      } finally {
        sim.dispose();
      }
    }
  });

  it.each(ENGINES)(
    "restores a checkpoint taken while the ball is in the net (%s)",
    async (engine) => {
      const sim = await match(engine, "net-checkpoint", "rain");
      const twin = await match("compat", "net-checkpoint", "rain");
      try {
        strike(sim, { x: 46, height: 0.4, vx: 24, vy: 2 });
        while (!sim.stats.home.goals) sim.step(MATCH_SIMULATION_STEP, 6);
        for (let tick = 0; tick < 20; tick += 1) sim.step(MATCH_SIMULATION_STEP, 6);
        const saved = sim.checkpoint();
        expect(saved.goalFlow).toMatchObject({ scorer: "home", end: 1 });
        const authority =
          engine === "rapier"
            ? await createRapierBallAuthority({ contactPhysicsRevision: 10 })
            : undefined;
        twin.restoreCheckpoint(structuredClone(saved), authority);
        for (let tick = 0; tick < 1200; tick += 1) {
          sim.step(MATCH_SIMULATION_STEP, 6);
          twin.step(MATCH_SIMULATION_STEP, 6);
        }
        expect(twin.checkpoint().state).toEqual(sim.checkpoint().state);
        for (const goalFlow of [
          { scorer: "home", end: 1, remaining: 4 },
          { scorer: "home", end: 0, remaining: 1 },
          { scorer: "nobody", end: 1, remaining: 1 },
          null,
        ])
          expect(() => twin.restoreCheckpoint({ ...saved, goalFlow } as never, authority)).toThrow(
            "Invalid goal checkpoint",
          );
      } finally {
        sim.dispose();
        twin.dispose();
      }
    },
  );

  it.each(ENGINES)(
    "gives every shot one entry and every goal a ball over the line (%s)",
    async (engine) => {
      for (const seed of ["ledger-1", "ledger-2", "ledger-3"]) {
        const sim = await match(engine, seed);
        try {
          let goals = 0;
          let overLine = 0;
          for (let tick = 0; !sim.finished && tick < MATCH_SIMULATION_TICK_LIMIT; tick += 1) {
            sim.step(MATCH_SIMULATION_STEP, 6);
            const total = sim.stats.home.goals + sim.stats.away.goals;
            if (total === goals) continue;
            goals = total;
            if (Math.abs(sim.ball.x) >= 52.62 && Math.abs(sim.ball.z) < 3.66) overLine += 1;
          }
          expect(sim.finished).toBe(true);
          const shots = sim.stats.home.shots + sim.stats.away.shots;
          expect(sim.shotMap).toHaveLength(shots);
          const own = sim.scorers.filter((goal) => goal.name === "Gol contra").length;
          expect(sim.shotMap.filter((shot) => shot.result === "goal")).toHaveLength(goals - own);
          expect(sim.scorers).toHaveLength(goals);
          expect(overLine).toBe(goals);
        } finally {
          sim.dispose();
        }
      }
    },
    60_000,
  );
});
