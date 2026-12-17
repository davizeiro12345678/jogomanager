import { describe, expect, it, vi } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import { createRapierBallAuthority } from "./rapier-ball-authority";
import { FIELD_X, LIVE_MATCH_CLOCK_SCALE, MATCH_SIMULATION_STEP, MatchSim } from "./sim";
import { resolveShot } from "./sim-ball-duels";
import { PENALTY_DIST, shootoutWinner } from "./sim-rules";

function createV9(seed = "contact-v9", weather: "clear" | "rain" | "heat" = "clear") {
  return new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), seed, {
    rulesRevision: 2,
    contactPhysicsRevision: 9,
    weather,
  });
}

describe("contact physics revision 9 & shootout flight", () => {
  it("aligns compat stationary holder offset with Rapier facing while keeping v8 unchanged", async () => {
    const v8 = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "holder-v8", {
      rulesRevision: 2,
      contactPhysicsRevision: 8,
    });
    const v9 = createV9("holder-v9");
    const rapierSim = createV9("holder-rapier");
    rapierSim.setBallPhysicsAuthority(await createRapierBallAuthority());
    try {
      for (const sim of [v8, v9, rapierSim]) {
        const awayHolder = sim.players.find((p) => p.side === "away" && p.pos === "FW")!;
        awayHolder.x = 12;
        awayHolder.z = -4;
        awayHolder.vx = 0;
        awayHolder.vz = 0;
        sim.ball.holder = awayHolder.id;
        sim.restartTimer = 2;
        sim.synchronizeBallPhysics();
        sim.step(MATCH_SIMULATION_STEP, 1);
      }
      expect(v8.ball.x).toBeCloseTo(12, 4);
      expect(v9.ball.x).toBeCloseTo(11.1, 4);
      expect(rapierSim.ball.x).toBeCloseTo(11.1, 4);
    } finally {
      v8.dispose();
      v9.dispose();
      rapierSim.dispose();
    }
  });

  it("animates shootout ball flight in rulesRevision 2 while keeping rulesRevision 1 immediate", () => {
    const legacy = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "shootout-flight", {
      knockout: true,
      rulesRevision: 1,
    });
    const revised = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "shootout-flight", {
      knockout: true,
      rulesRevision: 2,
    });
    try {
      for (const sim of [legacy, revised]) {
        sim.phase = "shootout";
        Reflect.set(sim, "shootoutTurn", "home");
        Reflect.get(sim, "setupShootoutKick").call(sim);
      }

      // Advance through the 1.8s pre-kick timer at 30 Hz.
      for (let i = 0; i < 55; i++) {
        legacy.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        revised.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
      }
      // On the kick tick: rulesRevision 1 resets back to the penalty spot immediately,
      // while rulesRevision 2 keeps the ball flying toward goal.
      expect(legacy.shootout).toHaveLength(1);
      expect(revised.shootout).toHaveLength(1);
      expect(legacy.ball.x).toBeCloseTo(FIELD_X - PENALTY_DIST, 4);
      expect(legacy.ball.vx).toBe(0);
      expect(revised.ball.vx).toBeGreaterThan(10);

      let maxBallX = revised.ball.x;
      for (let i = 0; i < 15; i++) {
        revised.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        maxBallX = Math.max(maxBallX, revised.ball.x);
      }
      expect(maxBallX).toBeGreaterThan(FIELD_X - PENALTY_DIST + 4);

      // Checkpoint & restore mid-flight preserves exact shootout flight state and final outcome.
      const midCheckpoint = revised.checkpoint();
      const restored = new MatchSim(
        buildTeamSetup("fla"),
        buildTeamSetup("pal"),
        "shootout-flight",
        {
          knockout: true,
          rulesRevision: 2,
        },
      );
      try {
        restored.restoreCheckpoint(midCheckpoint);
        expect(restored.checkpoint()).toEqual(midCheckpoint);

        let guard = 0;
        while (!revised.finished && guard++ < 2000) {
          revised.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
          restored.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        }
        expect(revised.finished).toBe(true);
        expect(shootoutWinner(revised.shootout)).not.toBeNull();
        expect(restored.checkpoint()).toEqual(revised.checkpoint());
      } finally {
        restored.dispose();
      }
    } finally {
      legacy.dispose();
      revised.dispose();
    }
  });

  it("rejects tampered shootout flight checkpoint fields atomically", () => {
    const sim = createV9("shootout-checkpoint-validation");
    try {
      const valid = sim.checkpoint();
      for (const bad of [
        { shootoutFlightT: -0.1 },
        { shootoutFlightT: Number.NaN },
        { shootoutFlightT: 99 },
        { shootoutHoldOutcome: "yes" },
        { shootoutFlightT: 0, shootoutHoldOutcome: true },
      ]) {
        const corrupted = structuredClone(valid);
        Object.assign(corrupted.state, bad);
        expect(() => sim.restoreCheckpoint(corrupted)).toThrow(/shootout/i);
        expect(sim.checkpoint()).toEqual(valid);
      }
    } finally {
      sim.dispose();
    }
  });

  it("triggers saveHigh and wide keeper parry angles in revision 9", () => {
    const sim = createV9("parry-v9");
    try {
      const shooter = sim.players.find((p) => p.side === "home" && p.pos === "FW")!;
      const gk = sim.players.find((p) => p.side === "away" && p.pos === "GK")!;
      gk.x = FIELD_X - 1.5;
      gk.z = 0;
      gk.defending = 90;
      sim.ball = { x: FIELD_X - 1.4, z: 0.7, height: 1.85, vx: 28, vz: 0, holder: null };
      sim.pendingShot = {
        side: "home",
        shooter: shooter.id,
        outcome: "saved",
        fromX: 32,
        fromZ: 0,
        targetZ: 0.7,
        xg: 0.25,
        bigChance: false,
        bodyPart: "foot",
      };
      // rnd() = 0.2 -> saveHigh (<0.7), parry (<0.45), speedNoise=0.2, bounceNoise=0.2
      vi.spyOn(sim, "rnd").mockReturnValue(0.2);
      expect(resolveShot(sim, { x: FIELD_X - 2.6, z: 0.5, height: 1.7 })).toBe(true);
      expect(gk.action).toBe("saveHigh");
      expect(sim.ball.vx).toBeLessThan(0);
      expect(Math.abs(sim.ball.vz)).toBeGreaterThan(Math.abs(sim.ball.vx) * 0.45);
    } finally {
      sim.dispose();
    }
  });

  it("produces bit-identical v9 + v4 matches across repeated runs with identical seed", () => {
    const run = () => {
      const sim = new MatchSim(
        buildTeamSetup("fla", "4-3-3", 2, 1, { cpu: false }),
        buildTeamSetup("pal", "4-4-2", 2, 1, { tacticalAiRevision: 4 }),
        "v9-determinism-seed",
        { rulesRevision: 2, contactPhysicsRevision: 9, weather: "rain" },
      );
      try {
        for (let tick = 0; tick < 1800 && !sim.finished; tick++) {
          sim.step(MATCH_SIMULATION_STEP, LIVE_MATCH_CLOCK_SCALE);
        }
        return sim.checkpoint();
      } finally {
        sim.dispose();
      }
    };
    expect(run()).toEqual(run());
  }, 20_000);
});
