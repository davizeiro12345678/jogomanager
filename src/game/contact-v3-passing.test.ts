import { describe, expect, it, vi } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import { MatchSim } from "./sim";
const create = () =>
  new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "v3-pass", {
    rulesRevision: 2,
    contactPhysicsRevision: 3,
  });
describe("v3 passing decisions", () => {
  it("selects an available legal outlet instead of an offside receiver", () => {
    const sim = create();
    try {
      const holder = sim.players.find((p) => p.side === "home" && p.pos === "GK")!;
      const [safe, illegal] = sim.players.filter((p) => p.side === "home" && p !== holder);
      for (const p of sim.players) {
        p.x = p.side === "away" ? 10 : -45;
        p.z = 28;
        p.vx = p.vz = 0;
      }
      holder.x = holder.z = 0;
      safe!.x = -8;
      safe!.z = 4;
      illegal!.x = 25;
      illegal!.z = 0;
      sim.ball.x = 0.8;
      sim.ball.z = 0.4;
      sim.ball.holder = holder.id;
      sim.resetOffsidePhase();
      vi.spyOn(sim, "rnd").mockReturnValue(0);
      (sim as unknown as { decide(p: typeof holder): void }).decide(holder);
      expect(sim.pass?.to).toBe(safe!.id);
      expect(sim.offsideAtContact(illegal!)).toBe(true);
      expect(sim.ball.vx).toBeLessThan(0);
      const dx = safe!.x - sim.ball.x,
        dz = safe!.z - sim.ball.z;
      expect(Math.abs(sim.ball.vx * dz - sim.ball.vz * dx)).toBeLessThan(1e-8);
      expect(sim.pass!.until - sim.time).toBeGreaterThanOrEqual(2.7);
    } finally {
      sim.dispose();
    }
  });
  it("keeps the intended receiver in the pursuit group even when other players are nearer", () => {
    const sim = create();
    try {
      const holder = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
      const receiver = sim.players.find(
        (p) => p.side === "home" && p !== holder && p.pos !== "GK",
      )!;
      for (const p of sim.players) {
        p.x = p.z = 0;
        p.vx = p.vz = 0;
      }
      receiver.x = 20;
      sim.ball.holder = null;
      sim.ball.x = sim.ball.z = 0;
      sim.ball.vx = 15;
      sim.ball.vz = 0;
      sim.pass = { from: holder.id, to: receiver.id, fromX: 0, dir: 1, until: 3, side: "home" };
      expect(sim.chasers().has(receiver.id)).toBe(true);
      expect(sim.chasers().has(holder.id)).toBe(false);
    } finally {
      sim.dispose();
    }
  });
});
