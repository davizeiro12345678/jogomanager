import { describe, expect, it, vi } from "vitest";
import { glancingBlockResponse, missedCushionResponse } from "./match-physics-extras";
import { buildTeamSetup } from "./quickMatch";
import { FIELD_X, MATCH_SIMULATION_STEP, MatchSim } from "./sim";
import { controlBall, tryBlock } from "./sim-ball-duels";
import type { ContactPhysicsRevision } from "./match-execution-contract";

const incident = {
  vx: 30,
  vz: 0,
  vy: 0,
  playerVx: 0,
  playerVz: 0,
  offsetX: -1,
  offsetZ: 0,
  height: 0.12,
};

function fixture(revision: ContactPhysicsRevision) {
  const match = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "block-angle-v8", {
    rulesRevision: 2,
    contactPhysicsRevision: revision,
  });
  const defender = match.players.find((p) => p.side === "away" && p.pos !== "GK")!;
  const passer = match.players.find((p) => p.side === "home" && p.pos !== "GK")!;
  for (const player of match.players) Object.assign(player, { x: 5, z: 20, vx: 0, vz: 0 });
  Object.assign(defender, { x: 0, z: 0 });
  match.pass = {
    from: passer.id,
    to: match.players.find((p) => p.side === "home" && p.id !== passer.id)!.id,
    fromX: -4,
    dir: 1,
    until: 1,
    side: "home",
  };
  match.lastTouch = "home";
  return { match, defender };
}

describe("v8 direction-aware contact", () => {
  it("retains tangent on a grazing hit but rebounds a square impact", () => {
    const square = glancingBlockResponse(incident, false, 78);
    const graze = glancingBlockResponse({ ...incident, offsetX: -0.35, offsetZ: 1.2 }, false, 78);
    expect(square.vx).toBeLessThan(0);
    expect(graze.vx).toBeGreaterThan(17);
    expect(graze.vz).toBeGreaterThan(0);
    expect(graze.vy).toBeLessThan(square.vy);
    expect(Math.hypot(graze.vx, graze.vz, graze.vy)).toBeLessThan(30);
    expect(graze.spin).not.toBe(0);
  });

  it("is invariant under field mirroring and moving into the ball increases rebound", () => {
    const sample = { ...incident, offsetX: -0.6, offsetZ: 1.0, playerVx: -3, playerVz: 0.4 };
    const moving = glancingBlockResponse(sample, true, 86);
    const mirrored = glancingBlockResponse(
      { ...sample, vx: -sample.vx, offsetX: -sample.offsetX, playerVx: -sample.playerVx },
      true,
      86,
    );
    expect(mirrored.vx).toBeCloseTo(-moving.vx, 12);
    expect(mirrored.vz).toBeCloseTo(moving.vz, 12);
    expect(mirrored.vy).toBeCloseTo(moving.vy, 12);
    expect(mirrored.spin).toBeCloseTo(-moving.spin, 12);
    const stand = glancingBlockResponse(incident, false, 78);
    const step = glancingBlockResponse({ ...incident, playerVx: -4 }, false, 78);
    expect(step.vx).toBeLessThan(stand.vx);
  });

  it("makes wet mishits spill faster without flipping an aerial descent upward", () => {
    const aerial = { ...incident, offsetX: -0.4, offsetZ: 0.9, height: 1.7, vy: -2 };
    const dry = missedCushionResponse(aerial, "clear", 0.65);
    const wet = missedCushionResponse(aerial, "rain", 0.65);
    expect(Math.hypot(wet.vx, wet.vz)).toBeGreaterThan(Math.hypot(dry.vx, dry.vz));
    expect(wet.vy).toBeLessThan(0);
    expect(wet.beforeTrap).toBeGreaterThan(0);
  });

  it.each([7, 8] as const)("runs through the actual swept block and keeps v%d semantics", (rev) => {
    const { match } = fixture(rev);
    try {
      const from = { x: -1.3, z: 1.2, height: 0.12 };
      match.ball = { x: 0.1, z: 1.2, height: 0.12, vx: 42, vz: 0, holder: null };
      vi.spyOn(match, "rnd").mockReturnValue(0.5);
      expect(tryBlock(match, MATCH_SIMULATION_STEP, from)).toBe(true);
      expect(match.ball.x).toBeCloseTo(-0.35, 12);
      expect(match.pass).toBeNull();
      expect(match.lastTouch).toBe("away");
      if (rev === 7) {
        expect(match.ball.vx).toBeLessThan(0);
        expect(match.ballSpin).toBe(0);
      } else {
        expect(match.ball.vx).toBeGreaterThan(23);
        expect(match.looseTime).toBeLessThan(0);
        expect(match.ballSpin).not.toBe(0);
      }
    } finally {
      match.dispose();
    }
  });

  it.each([7, 8] as const)("orders defender contact after a goal-line crossing in v%d", (rev) => {
    const { match, defender } = fixture(rev);
    try {
      defender.x = FIELD_X + 0.8;
      match.ball = { x: FIELD_X + 0.25, z: 0, height: 0.12, vx: 36, vz: 0, holder: null };
      const from = { x: FIELD_X - 0.95, z: 0, height: 0.12 };
      const random = vi.spyOn(match, "rnd").mockReturnValue(0);
      expect(tryBlock(match, MATCH_SIMULATION_STEP, from)).toBe(rev === 7);
      if (rev === 8) {
        expect(random).not.toHaveBeenCalled();
        expect(match.lastTouch).toBe("home");
        expect(match.pass).not.toBeNull();
      }
    } finally {
      match.dispose();
    }
  });

  it("still recognizes a legal block before an end-line crossing in the same tick", () => {
    const { match, defender } = fixture(8);
    try {
      defender.x = FIELD_X + 0.64;
      match.ball = { x: FIELD_X + 0.25, z: 0, height: 0.12, vx: 36, vz: 0, holder: null };
      const from = { x: FIELD_X - 0.95, z: 0, height: 0.12 };
      vi.spyOn(match, "rnd").mockReturnValue(0);
      expect(tryBlock(match, MATCH_SIMULATION_STEP, from)).toBe(true);
      expect(match.ball.x).toBeCloseTo(FIELD_X - 0.61, 12);
      expect(match.lastTouch).toBe("away");
    } finally {
      match.dispose();
    }
  });

  it("releases an aerial first-touch mistake at the real height and freezes that change out of v7", () => {
    for (const rev of [7, 8] as const) {
      const { match, defender } = fixture(rev);
      try {
        match.ball = { x: -0.4, z: 0.9, height: 1.7, vx: 26, vz: 0, holder: null };
        match.ballVy = -2;
        vi.spyOn(match, "rnd").mockReturnValue(0.99);
        controlBall(match, defender, 26, 1.7);
        expect(match.ball.holder).toBeNull();
        expect(match.stats.away.interceptions).toBe(1);
        expect(match.pass).toBeNull();
        expect(match.ball.height).toBe(rev === 8 ? 1.7 : 0.9);
        expect(match.ballVy).toBeCloseTo(rev === 8 ? -1.09 : 1.4, 12);
        expect(match.looseTime).toBe(rev === 8 ? -0.16 : 0.4);
      } finally {
        match.dispose();
      }
    }
  });

  it("reproduces an identical v8 checkpoint and its continuation", () => {
    const first = fixture(8).match;
    const second = fixture(8).match;
    try {
      for (let step = 0; step < 480; step++) first.step(MATCH_SIMULATION_STEP, 6);
      const saved = first.checkpoint();
      second.restoreCheckpoint(saved);
      expect(second.executionContract().contactPhysicsRevision).toBe(8);
      for (let step = 0; step < 360; step++) {
        first.step(MATCH_SIMULATION_STEP, 6);
        second.step(MATCH_SIMULATION_STEP, 6);
      }
      expect(first.checkpoint()).toEqual(second.checkpoint());
    } finally {
      first.dispose();
      second.dispose();
    }
  });
});
