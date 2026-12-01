import { describe, expect, it, vi } from "vitest";
import { sweptMovingBallPlayerContact } from "./match-physics-extras";
import { MatchSim } from "./sim";
import { buildTeamSetup } from "./quickMatch";

describe("contact v4: moving defender, v3 historical replay unchanged", () => {
  it("finds first entry of two crossing trajectories, instead of closest approach", () => {
    const hit = sweptMovingBallPlayerContact(-3, 0, 3, 0, 0, 3, 0, -3, 0.6);
    expect(hit).not.toBeNull();
    expect(hit!.fraction).toBeCloseTo(0.5 - 0.6 / Math.sqrt(72), 8);
    expect(hit!.distance).toBeCloseTo(0.6, 8);
  });

  it("detects first surface contact when the defender is stationary", () => {
    const hit = sweptMovingBallPlayerContact(-3, 0, 3, 0, 0, 0, 0, 0, 1.25);
    expect(hit?.fraction).toBeCloseTo(1.75 / 6, 8);
    expect(hit?.distance).toBeCloseTo(1.25, 8);
  });

  it("never invents a collision for parallel motion or a near miss in time", () => {
    expect(sweptMovingBallPlayerContact(-3, 0, 3, 0, -3, 2, 3, 2, 1.25)).toBeNull();
    expect(sweptMovingBallPlayerContact(-2, 0, 2, 0, 0, 2, 0, 5, 0.5)).toBeNull();
    expect(sweptMovingBallPlayerContact(0, 0, 0, 0, 0, 0.5, 0, 0.5, 1)).toEqual({
      fraction: 0,
      distance: 0.5,
    });
  });

  it("rejects nonfinite coordinates and invalid radii", () => {
    expect(sweptMovingBallPlayerContact(0, 0, 1, 0, 0, 0, Infinity, 0, 1)).toBeNull();
    expect(sweptMovingBallPlayerContact(0, 0, 1, 0, 0, 0, 0, 0, 0)).toBeNull();
    expect(sweptMovingBallPlayerContact(0, 0, 1, 0, 0, 0, 0, 0, 4)).toBeNull();
  });

  it("v4 blocks a moving defender crossing the pass while the stationary endpoint is out of reach", () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "v3-moving-defender", {
      rulesRevision: 2,
      contactPhysicsRevision: 4,
    });
    try {
      const passer = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
      const receiver = sim.players.find((p) => p.side === "home" && p !== passer)!;
      const defender = sim.players.find((p) => p.side === "away" && p.pos !== "GK")!;
      for (const p of sim.players) {
        p.x = 25;
        p.z = p.side === "home" ? -15 : 15;
        p.vx = p.vz = 0;
      }
      defender.x = 0;
      defender.z = 1.7;
      defender.vz = 13.5;
      sim.ball = { x: 1.15, z: 0, vx: 34.5, vz: 0, height: 0.85, holder: null };
      sim.pass = { from: passer.id, to: receiver.id, fromX: -3, dir: 1, until: 2, side: "home" };
      sim.lastTouch = "home";
      vi.spyOn(sim, "rnd").mockReturnValue(0);
      const blocked = sim.tryBlock(1 / 15, { x: -1.15, z: 0, height: 0.8 });
      expect(blocked).toBe(true);
      expect(defender.tackles).toBe(1);
      expect(sim.ball.x).toBeLessThan(0.5);
      expect(sim.pass).toBeNull();
    } finally {
      sim.dispose();
    }
  });

  it("preserves the recorded v3 stationary-defender contact semantics", () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "v3-recorded-contact", {
      rulesRevision: 2,
      contactPhysicsRevision: 3,
    });
    try {
      const passer = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
      const receiver = sim.players.find((p) => p.side === "home" && p !== passer)!;
      const defender = sim.players.find((p) => p.side === "away" && p.pos !== "GK")!;
      for (const p of sim.players) {
        p.x = 25;
        p.z = p.side === "home" ? -15 : 15;
        p.vx = p.vz = 0;
      }
      defender.x = 0;
      defender.z = 1.7;
      defender.vz = 13.5;
      sim.ball = { x: 1.15, z: 0, vx: 34.5, vz: 0, height: 0.85, holder: null };
      sim.pass = { from: passer.id, to: receiver.id, fromX: -3, dir: 1, until: 2, side: "home" };
      sim.lastTouch = "home";
      const random = vi.spyOn(sim, "rnd").mockReturnValue(0);
      expect(sim.tryBlock(1 / 15, { x: -1.15, z: 0, height: 0.8 })).toBe(false);
      expect(defender.tackles).toBe(0);
      expect(random).not.toHaveBeenCalled();
    } finally {
      sim.dispose();
    }
  });

  it("does not alter the historical v2 swept-contact path", () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "v2-moving-defender", {
      contactPhysicsRevision: 2,
    });
    try {
      const passer = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
      const receiver = sim.players.find((p) => p.side === "home" && p !== passer)!;
      const defender = sim.players.find((p) => p.side === "away" && p.pos !== "GK")!;
      for (const p of sim.players) {
        p.x = 25;
        p.z = p.side === "home" ? -15 : 15;
        p.vx = p.vz = 0;
      }
      defender.x = 0;
      defender.z = 1.7;
      defender.vz = 13.5;
      sim.ball = { x: 1.15, z: 0, vx: 34.5, vz: 0, height: 0.85, holder: null };
      sim.pass = { from: passer.id, to: receiver.id, fromX: -3, dir: 1, until: 2, side: "home" };
      sim.lastTouch = "home";
      const random = vi.spyOn(sim, "rnd").mockReturnValue(0);
      expect(sim.tryBlock(1 / 15, { x: -1.15, z: 0, height: 0.8 })).toBe(false);
      expect(random).not.toHaveBeenCalled();
    } finally {
      sim.dispose();
    }
  });
});
