import { describe, expect, it } from "vitest";
import { MatchSim } from "./sim";
import { buildTeamSetup } from "./quickMatch";

describe("v3 pass receiver eligibility", () => {
  it("cancels a pending receiver assignment upon dismissal without stopping the ball", () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "dismissed-receiver", {
      rulesRevision: 2,
      contactPhysicsRevision: 3,
    });
    try {
      const receiver = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
      const passer = sim.players.find(
        (p) => p.side === "home" && p.id !== receiver.id && p.pos !== "GK",
      )!;
      sim.ball.holder = null;
      sim.ball.vx = 12;
      sim.ball.vz = 3;
      sim.pass = {
        to: receiver.id,
        from: passer.id,
        until: sim.time + 2.7,
        fromX: passer.x,
        dir: 1,
        side: "home",
      };
      sim.sendOff(receiver, "QA");
      expect(sim.pass).toBeNull();
      expect(sim.ball).toMatchObject({ holder: null, vx: 12, vz: 3 });
      expect(sim.chasers().has(receiver.id)).toBe(false);
    } finally {
      sim.dispose();
    }
  });
  it("retains historical receiver assignment for legacy replay revisions", () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "dismissed-legacy", {
      rulesRevision: 2,
      contactPhysicsRevision: 2,
    });
    try {
      const receiver = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
      sim.pass = { to: receiver.id, from: "legacy", until: 1, fromX: 0, dir: 1, side: "home" };
      sim.sendOff(receiver, "QA");
      expect(sim.pass?.to).toBe(receiver.id);
    } finally {
      sim.dispose();
    }
  });
});
