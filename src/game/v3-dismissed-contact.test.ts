import { describe, expect, it } from "vitest";
import { MatchSim, FIELD_X, FIELD_Z } from "./sim";
import { buildTeamSetup } from "./quickMatch";

describe("dismissed athletes have no physical collider in v3", () => {
  it("does not push an active athlete into the pitch from an invisible dismissed body", () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "dismissed-contact-v3", {
      rulesRevision: 2,
      contactPhysicsRevision: 3,
    });
    try {
      const ghost = sim.players.find((p) => p.side === "away" && p.pos !== "GK")!;
      const active = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
      ghost.x = 1;
      sim.sendOff(ghost, "QA");
      active.x = FIELD_X + 0.4;
      active.z = FIELD_Z + 0.4;
      active.vx = 1;
      active.vz = 1;
      const before = { x: active.x, z: active.z, vx: active.vx, vz: active.vz };
      const ghostBefore = { x: ghost.x, z: ghost.z, vx: ghost.vx, vz: ghost.vz };
      sim["separate"]();
      expect({ x: active.x, z: active.z, vx: active.vx, vz: active.vz }).toEqual(before);
      expect({ x: ghost.x, z: ghost.z, vx: ghost.vx, vz: ghost.vz }).toEqual(ghostBefore);
    } finally {
      sim.dispose();
    }
  });
  it("continues to resolve contact between two active athletes", () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "active-contact-v3", {
      rulesRevision: 2,
      contactPhysicsRevision: 3,
    });
    try {
      const a = sim.players.find((p) => p.side === "away" && p.pos !== "GK")!;
      const b = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
      a.x = FIELD_X - 2;
      a.z = FIELD_Z - 2;
      a.vx = 1;
      a.vz = 0;
      b.x = a.x + 0.9;
      b.z = a.z;
      b.vx = -1;
      b.vz = 0;
      const oldDistance = b.x - a.x;
      sim["separate"]();
      expect(b.x - a.x).toBeGreaterThan(oldDistance);
      expect(b.x - a.x).toBeLessThanOrEqual(oldDistance + 0.141);
      expect(b.vx - a.vx).toBeGreaterThanOrEqual(0);
    } finally {
      sim.dispose();
    }
  });
});
