import { describe, expect, it, vi } from "vitest";
import { validExecutionContract } from "./match-execution-contract";
import { buildTeamSetup } from "./quickMatch";
import { createRapierBallAuthority } from "./rapier-ball-authority";
import { MatchSim, MATCH_SIMULATION_STEP } from "./sim";
import { pressure } from "./sim-ball-duels";

function challengeFixture(revision: 6 | 7) {
  const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "contact-v7-tackle", {
    rulesRevision: 2,
    contactPhysicsRevision: revision,
    weather: "clear",
  });
  const holder = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
  const [first, second] = sim.players.filter((p) => p.side === "away" && p.pos !== "GK");
  for (const [index, p] of sim.players.entries()) {
    p.x = 20 + index;
    p.z = p.side === "home" ? -18 : 18;
    p.vx = p.vz = 0;
  }
  holder.x = holder.z = 0;
  holder.vx = 6;
  first!.x = -0.65;
  first!.z = 0;
  second!.x = 1.65;
  second!.z = 0.25;
  sim.ball = { x: 0.9, z: 0, height: 0.12, vx: 0, vz: 0, holder: holder.id };
  sim.lastTouch = "home";
  sim.restartTimer = 0;
  return { sim, holder, first: first!, second: second! };
}

function forceCleanSlide(sim: MatchSim) {
  return vi.spyOn(sim, "rnd").mockReturnValueOnce(0).mockReturnValueOnce(0).mockReturnValue(1);
}

describe("v7 clean tackle contact", () => {
  it("chooses a ball-reachable opponent rather than a nearer opponent behind the carrier", () => {
    const { sim, holder, first, second } = challengeFixture(7);
    const random = forceCleanSlide(sim);
    try {
      pressure(sim, holder, MATCH_SIMULATION_STEP);
      expect(first.tackles).toBe(0);
      expect(second.tackles).toBe(1);
      expect(second.action).toBe("slide");
      expect(sim.ball).toMatchObject({ x: 0.9, z: 0, holder: null });
      expect(sim.ball.vx).toBeLessThan(0);
      expect(Math.hypot(sim.ball.vx, sim.ball.vz)).toBeGreaterThan(2);
      expect(sim.lastTouch).toBe("away");
    } finally {
      random.mockRestore();
      sim.dispose();
    }
  });

  it("preserves v6 body-nearest behavior and RNG order", () => {
    const { sim, holder, first, second } = challengeFixture(6);
    const random = forceCleanSlide(sim);
    try {
      pressure(sim, holder, MATCH_SIMULATION_STEP);
      expect([first.tackles, second.tackles]).toEqual([0, 0]);
      expect(random).not.toHaveBeenCalled();
      expect(sim.ball.holder).toBe(holder.id);
      first.x = 10;
      pressure(sim, holder, MATCH_SIMULATION_STEP);
      expect(second.tackles).toBe(1);
      expect(sim.ball.holder).toBe(second.id);
    } finally {
      random.mockRestore();
      sim.dispose();
    }
  });

  it("reproduces the shorter ball displacement on the same Rapier contact", async () => {
    for (const revision of [6, 7] as const) {
      const { sim, holder, first, second } = challengeFixture(revision);
      first.x = -12;
      second.vx = 2;
      sim.setBallPhysicsAuthority(await createRapierBallAuthority());
      const random = forceCleanSlide(sim);
      try {
        const { x, z } = sim.ball;
        pressure(sim, holder, MATCH_SIMULATION_STEP);
        expect(second.tackles).toBe(1);
        expect(sim.ball.holder).toBe(revision === 6 ? second.id : null);
        expect(Math.hypot(sim.ball.x - x, sim.ball.z - z)).toBeLessThan(0.0001);
        random.mockRestore();
        sim.step(MATCH_SIMULATION_STEP);
        const displacement = Math.hypot(sim.ball.x - x, sim.ball.z - z);
        if (revision === 6) {
          expect(displacement).toBeGreaterThan(1.5);
        } else {
          expect(sim.ball.holder).toBeNull();
          expect(displacement).toBeGreaterThan(0.02);
          expect(displacement).toBeLessThan(0.3);
        }
      } finally {
        random.mockRestore();
        sim.dispose();
      }
    }
  });

  it("keeps a Rapier tackle at the contact position, advances loose, and restores deterministically", async () => {
    const { sim, holder } = challengeFixture(7);
    const { sim: replay } = challengeFixture(7);
    const authority = await createRapierBallAuthority();
    const replayAuthority = await createRapierBallAuthority();
    sim.setBallPhysicsAuthority(authority);
    const random = forceCleanSlide(sim);
    try {
      const initial = { x: sim.ball.x, z: sim.ball.z };
      pressure(sim, holder, MATCH_SIMULATION_STEP);
      expect(sim.ball.holder).toBeNull();
      expect(sim.ball.x).toBeCloseTo(initial.x);
      expect(sim.ball.z).toBeCloseTo(initial.z);
      expect(validExecutionContract(sim.executionContract())).toBe(true);
      random.mockRestore();
      replay.restoreCheckpoint(sim.checkpoint(), replayAuthority);
      sim.step(MATCH_SIMULATION_STEP);
      replay.step(MATCH_SIMULATION_STEP);
      expect(sim.ball.holder).toBeNull();
      const distance = Math.hypot(sim.ball.x - initial.x, sim.ball.z - initial.z);
      expect(distance).toBeGreaterThan(0.02);
      expect(distance).toBeLessThan(0.4);
      expect(replay.checkpoint()).toEqual(sim.checkpoint());
    } finally {
      random.mockRestore();
      sim.dispose();
      replay.dispose();
    }
  });

  it("does not dislodge a held ball with a dismissed defender or a missed reach", () => {
    const { sim, holder, second } = challengeFixture(7);
    const random = forceCleanSlide(sim);
    try {
      second.sentOff = true;
      pressure(sim, holder, MATCH_SIMULATION_STEP);
      expect(random).not.toHaveBeenCalled();
      expect(sim.ball.holder).toBe(holder.id);
    } finally {
      random.mockRestore();
      sim.dispose();
    }
  });
});
