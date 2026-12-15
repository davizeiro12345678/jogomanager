import { describe, expect, it } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import {
  LIVE_MATCH_CLOCK_SCALE,
  MATCH_SIMULATION_STEP,
  MATCH_SIMULATION_TICK_LIMIT,
  MatchSim,
} from "./sim";
import {
  attackAsUnit,
  buildPassPriorities,
  scorePassChoice,
  defendAsUnit,
  keeperTargetPosition,
  planAttackingShape,
  planDefensiveShape,
} from "./tactical-ai-v3";
import type { Side } from "./sim-contracts";

type Athlete = Parameters<typeof planDefensiveShape>[0][number];
function athlete(
  id: string,
  side: Side,
  pos: string,
  x: number,
  z: number,
  slotZ = 0,
  overrides: Partial<Athlete> = {},
): Athlete {
  return {
    id,
    side,
    pos,
    x,
    z,
    slotZ,
    vx: 0,
    vz: 0,
    pace: 70,
    stamina: 80,
    defending: 65,
    sentOff: false,
    ...overrides,
  };
}
const pressureFixture = () => {
  const carrier = athlete("carrier", "away", "FW", 8, 26, 0, { vx: -4 });
  const threat = athlete("inside", "away", "FW", -4, 10);
  const harmlessWide = athlete("wide", "away", "MF", 7, 33);
  const presser = athlete("press", "home", "MF", 5, 25, 0.6);
  const screen = athlete("screen", "home", "MF", -2, 14);
  const back = athlete("back", "home", "DF", 6.3, 26, 0.65);
  const far = athlete("far", "home", "DF", -8, -23, -0.7);
  const expelled = athlete("expelled", "home", "FW", 7.5, 26, 0, { sentOff: true });
  const gk = athlete("gk", "home", "GK", 7, 26);
  return {
    carrier,
    screen,
    far,
    players: [carrier, threat, harmlessWide, presser, screen, back, far, expelled, gk],
  };
};
function game(seed: string, revision?: 2 | 3 | 4) {
  return new MatchSim(
    buildTeamSetup("fla", "4-3-3", 2, 1, { cpu: false }),
    buildTeamSetup("pal", "4-4-2", 2, 1, revision ? { tacticalAiRevision: revision } : {}),
    seed,
    { rulesRevision: 2, contactPhysicsRevision: revision === 4 ? 9 : 7 },
  );
}

describe("tactical AI revision 3", () => {
  it("presses with one midfielder, screens the inside pass, and keeps the opposite defender wide", () => {
    const { carrier, far, screen, players } = pressureFixture();
    const plan = planDefensiveShape(players, "home", carrier, 1, 58, 0);
    expect(plan.press?.id).toBe("press");
    expect(plan.press?.x).toBeLessThan(carrier.x);
    expect(plan.underPressure).toBe(true);
    expect(plan.screen?.id).toBe("screen");
    expect(plan.screen?.z).toBeCloseTo(18.48, 4);
    expect(defendAsUnit(screen, plan, screen.x, screen.z)).toEqual(plan.screen);
    expect(defendAsUnit(far, plan, far.x, far.z).z).toBeLessThan(-20);
  });

  it("mirrors the same pressure and screening geometry when the CPU attacks left", () => {
    const { carrier, players } = pressureFixture();
    const mirror = (p: Athlete): Athlete => ({
      ...p,
      x: -p.x,
      vx: -p.vx,
      side: p.side === "home" ? "away" : "home",
    });
    const home = planDefensiveShape(players, "home", carrier, 1, 58, 0);
    const away = planDefensiveShape(players.map(mirror), "away", mirror(carrier), 1, 58, 0);
    expect(away.press).toEqual({ ...home.press, x: -home.press!.x });
    expect(away.screen).toEqual({ ...home.screen, x: -home.screen!.x });
  });

  it("increases the comeback press radius but refuses an exhausted presser", () => {
    const carrier = athlete("carrier", "away", "MF", 0, 0);
    const mf = athlete("midfield", "home", "MF", -13, 0);
    expect(planDefensiveShape([carrier, mf], "home", carrier, 0, 80, 0).press).toBeUndefined();
    expect(planDefensiveShape([carrier, mf], "home", carrier, 0, 80, -1).press?.id).toBe(mf.id);
    expect(
      planDefensiveShape([carrier, { ...mf, stamina: 13 }], "home", carrier, 0, 80, -1).press,
    ).toBeUndefined();
  });

  it("offers a backward outlet, a far-side switch and a separate onside runner", () => {
    const holder = athlete("holder", "home", "MF", 10, 15, 0.7);
    const outlet = athlete("outlet", "home", "MF", 2, 6);
    const switcher = athlete("switch", "home", "MF", 12, -19, -0.8);
    const runner = athlete("runner", "home", "FW", 24, 5, 0.1);
    const offsideInertia = athlete("other", "home", "FW", 28, -15, -0.6, { vx: 5 });
    const keeper = athlete("keeper", "away", "GK", 48, 0);
    const defender1 = athlete("defender1", "away", "DF", 28, 10);
    const defender2 = athlete("defender2", "away", "DF", 24, -6);
    const players = [
      holder,
      outlet,
      switcher,
      runner,
      offsideInertia,
      keeper,
      defender1,
      defender2,
    ];
    const plan = planAttackingShape(players, "home", holder, 10.8, 67, 0, 2);
    expect(plan.outlet?.id).toBe(outlet.id);
    expect(plan.outlet?.x).toBeLessThan(holder.x);
    expect(plan.switch?.id).toBe(switcher.id);
    expect(plan.switch?.z).toBeLessThan(-24);
    expect(plan.runner?.id).toBe(runner.id);
    expect(plan.onsideLine).toBe(28);
    expect(plan.runner?.x).toBeLessThan(28);
    expect(attackAsUnit(offsideInertia, plan, 40, -15, 1).x).toBeLessThan(26);
    expect(planAttackingShape(players, "home", holder, 10.8, 82, 1, 2).canOverlap).toBe(false);
  });

  it("prefers a clean weak-side switch to a crowded forward pass and does not override blocked lanes", () => {
    const priorities = buildPassPriorities({
      pressingDistance: 2,
      ownDepth: 9,
      mentality: 2,
      minute: 60,
      goalDifference: 0,
      holderZ: 17,
    });
    const switchPlay = {
      forward: 9,
      receiverZ: -18,
      forwardVelocity: 2,
      cover: 7,
      risk: 0.2,
      distance: 36,
    };
    const crowded = {
      forward: 16,
      receiverZ: 6,
      forwardVelocity: 4,
      cover: 1.6,
      risk: 4,
      distance: 19,
    };
    expect(scorePassChoice(priorities, switchPlay)).toBeGreaterThan(
      scorePassChoice(priorities, crowded),
    );
    expect(scorePassChoice(priorities, { ...switchPlay, risk: 10 })).toBeLessThan(
      scorePassChoice(priorities, crowded),
    );
  });

  it("recycles when protecting a lead but tries a clean progressive pass in a comeback", () => {
    const context = { pressingDistance: 2, ownDepth: -24, mentality: 2, minute: 81, holderZ: 3 };
    const leading = buildPassPriorities({ ...context, goalDifference: 1 });
    const trailing = buildPassPriorities({ ...context, goalDifference: -1 });
    const recycle = {
      forward: -5,
      receiverZ: 9,
      forwardVelocity: 0,
      cover: 6,
      risk: 0.2,
      distance: 8,
    };
    const progress = {
      forward: 14,
      receiverZ: -1,
      forwardVelocity: 3,
      cover: 5.3,
      risk: 1.7,
      distance: 16,
    };
    expect(scorePassChoice(leading, recycle)).toBeGreaterThan(scorePassChoice(leading, progress));
    expect(scorePassChoice(trailing, progress)).toBeGreaterThan(scorePassChoice(trailing, recycle));
  });

  it("sends one athlete for a neutral loose ball and preserves the second chaser in v2", () => {
    const v2 = game("loose-roles", 2);
    const v3 = game("loose-roles", 3);
    try {
      for (const sim of [v2, v3]) {
        sim.ball.holder = null;
        sim.ball.x = 1;
        sim.ball.z = 2;
        sim.ball.vx = 1;
        sim.ball.vz = 0;
      }
      const awayChasers = (sim: MatchSim) =>
        sim.players.filter((p) => p.side === "away" && sim.chasers().has(p.id));
      expect(awayChasers(v2)).toHaveLength(2);
      expect(awayChasers(v3)).toHaveLength(1);
    } finally {
      v2.dispose();
      v3.dispose();
    }
  });

  it("moves the designated midfielders on the pitch rather than making the nearest back chase", () => {
    function scenario(revision: 2 | 3) {
      const sim = game("v3-press-on-pitch", revision);
      try {
        const carrier = sim.players.find((p) => p.side === "home" && p.pos === "FW")!;
        const midfield = sim.players.filter((p) => p.side === "away" && p.pos === "MF");
        const back = sim.players.find((p) => p.side === "away" && p.pos === "DF")!;
        const [presser, screen] = midfield;
        if (!presser || !screen) throw new Error("Fixture requires two midfielders");
        const active = [carrier, presser, screen, back];
        for (const p of sim.players) {
          p.sentOff = !active.includes(p);
          p.vx = 0;
          p.vz = 0;
        }
        carrier.x = -8;
        carrier.z = 25;
        presser.x = -5;
        presser.z = 24;
        screen.x = 2;
        screen.z = 15;
        back.x = -6.25;
        back.z = 25;
        sim.ball.holder = carrier.id;
        sim.ball.x = carrier.x;
        sim.ball.z = carrier.z;
        sim.possession = "home";
        for (let i = 0; i < 23; i++) sim.moveOffBall(MATCH_SIMULATION_STEP);
        return {
          pressure: Math.hypot(presser.x - carrier.x, presser.z - carrier.z),
          lane: Math.hypot(screen.x - -1.85, screen.z - 16),
          back: Math.hypot(back.x - carrier.x, back.z - carrier.z),
        };
      } finally {
        sim.dispose();
      }
    }
    const old = scenario(2);
    const revised = scenario(3);
    expect(revised.pressure).toBeLessThan(old.pressure - 0.3);
    expect(revised.lane).toBeLessThan(old.lane);
    expect(revised.back).toBeGreaterThan(revised.pressure);
  });

  it("runs a complete same-seed match twice with the exact same canonical checkpoint", () => {
    function replay() {
      const sim = game("tactical-v3-replay", 3);
      try {
        let tick = 0;
        while (!sim.finished && tick++ < MATCH_SIMULATION_TICK_LIMIT)
          sim.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        expect(sim.finished).toBe(true);
        expect(sim.minute()).toBeGreaterThanOrEqual(90);
        return sim.checkpoint();
      } finally {
        sim.dispose();
      }
    }
    expect(replay()).toEqual(replay());
  }, 20_000);
});

describe("tactical AI revision 4", () => {
  it("triggers overlapping fullback runs and inside winger tucking on the ball flank", () => {
    const holder = athlete("holder", "home", "MF", 12, 14, 0.55);
    const fullback = athlete("fb", "home", "DF", 5, 22, 0.72, { stamina: 82, pace: 80 });
    const winger = athlete("wing", "home", "MF", 18, 22, 0.65);
    const keeper = athlete("gk", "away", "GK", 48, 0);
    const def1 = athlete("d1", "away", "DF", 34, 6);
    const def2 = athlete("d2", "away", "DF", 32, -8);
    const players = [holder, fullback, winger, keeper, def1, def2];

    const v3 = planAttackingShape(players, "home", holder, 12, 50, 0, 2, 3);
    const v4 = planAttackingShape(players, "home", holder, 12, 50, 0, 2, 4);
    expect(v3.overlap).toBeUndefined();
    expect(v4.overlap?.id).toBe(fullback.id);
    expect(v4.overlap?.x).toBeGreaterThan(holder.x);
    expect(v4.overlap?.z).toBeGreaterThan(25);
    expect(attackAsUnit(fullback, v4, 0, 0, 1)).toEqual(v4.overlap);
    expect(attackAsUnit(winger, v4, 22, 24, 1).z).toBeLessThan(20);
  });

  it("expands press trigger against touchline or back-facing ball carriers", () => {
    const carrier = athlete("carrier", "away", "DF", -10, 24, 0, { vx: 2.5 });
    const mf = athlete("mf", "home", "MF", -26, 20, 0.4);
    const v3 = planDefensiveShape([carrier, mf], "home", carrier, 1, 30, 0, 3);
    const v4 = planDefensiveShape([carrier, mf], "home", carrier, 1, 30, 0, 4);
    expect(v3.press).toBeUndefined();
    expect(v4.press?.id).toBe(mf.id);
    expect(v4.press?.sprint).toBeGreaterThan(1.22);
  });

  it("bisects central 1v1 and wide angles cleanly for keepers", () => {
    const central = keeperTargetPosition(-52.5, 1, -38, 1, 3.66);
    const wide = keeperTargetPosition(-52.5, 1, -38, 22, 3.66);
    expect(central.x).toBeGreaterThan(-52.5);
    expect(Math.abs(wide.z)).toBeGreaterThan(Math.abs(central.z));
    expect(Math.abs(wide.z)).toBeLessThan(3.66);
  });

  it("runs a complete same-seed v4/v9 match twice with bit-identical checkpoint", () => {
    function replay() {
      const sim = game("tactical-v4-replay", 4);
      try {
        let tick = 0;
        while (!sim.finished && tick++ < MATCH_SIMULATION_TICK_LIMIT)
          sim.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        expect(sim.finished).toBe(true);
        return sim.checkpoint();
      } finally {
        sim.dispose();
      }
    }
    expect(replay()).toEqual(replay());
  }, 20_000);
});
