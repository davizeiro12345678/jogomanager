import { describe, expect, it, vi } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import { MatchSim, MATCH_SIMULATION_STEP } from "./sim";
import { validExecutionContract } from "./match-execution-contract";
import { validMatchCommand } from "./match-command-validation";

describe("contact revision 4 preserves the historical revision 3 contract", () => {
  const create = (rev: 3 | 4) =>
    new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "moving-sweep-versioning", {
      rulesRevision: 2,
      contactPhysicsRevision: rev,
    });

  it("keeps the rev3 fixed-defender result for old replays", () => {
    const sim = create(3);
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
      expect(sim.executionContract().contactPhysicsRevision).toBe(3);
    } finally {
      sim.dispose();
    }
  });

  it("accepts the explicit new revision and rejects unknown contact variants", () => {
    const sim = create(4);
    try {
      const execution = sim.executionContract();
      expect(execution.contactPhysicsRevision).toBe(4);
      expect(validExecutionContract(execution)).toBe(true);
      expect(validExecutionContract({ ...execution, contactPhysicsRevision: 5 })).toBe(false);
      expect(
        validMatchCommand({
          id: 1,
          type: "startLive",
          home: buildTeamSetup("fla"),
          away: buildTeamSetup("pal"),
          seed: "revision4",
          contactPhysicsRevision: 4,
          rulesRevision: 2,
        }),
      ).toBe(true);
    } finally {
      sim.dispose();
    }
  });

  it("serializes revision 4 into the checkpoint and restores bit-for-bit deterministic state", () => {
    const original = create(4);
    const resumed = create(4);
    try {
      for (let i = 0; i < 40; i += 1) original.step(MATCH_SIMULATION_STEP, 6);
      const saved = original.checkpoint();
      expect(saved.execution?.contactPhysicsRevision).toBe(4);
      resumed.restoreCheckpoint(saved);
      expect(resumed.checkpoint()).toEqual(saved);
      for (let i = 0; i < 55; i += 1) {
        original.step(MATCH_SIMULATION_STEP, 6);
        resumed.step(MATCH_SIMULATION_STEP, 6);
      }
      expect(resumed.checkpoint()).toEqual(original.checkpoint());
    } finally {
      original.dispose();
      resumed.dispose();
    }
  });
});
