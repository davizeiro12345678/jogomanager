import { describe, expect, it } from "vitest";
import { MatchSim } from "./sim";
import { buildTeamSetup } from "./quickMatch";
import { snapshotMatch } from "./live-match";
import { recoverMatch } from "./match-recovery";
import { createRapierBallAuthority } from "./rapier-ball-authority";

describe("confirmed match recovery", () => {
  it("rejects invalid integration journals before changing state, PRNG or physics", () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "atomic-recovery");
    try {
      for (let i = 0; i < 12; i++) sim.step(1 / 30, 6);
      const current = sim.checkpoint();
      const older = structuredClone(current);
      older.state["time"] = 0;
      for (const remainders of [
        [],
        Array(sim.players.length).fill(NaN),
        Array(sim.players.length).fill(1),
      ]) {
        expect(() => sim.restoreCheckpoint({ ...older, athleteRemainders: remainders })).toThrow(
          /athlete/,
        );
        expect(sim.checkpoint()).toEqual(current);
      }
    } finally {
      sim.dispose();
    }
  });
  for (const rapier of [false, true])
    it(`restores PRNG, commands and fixed ticks (${rapier ? "Rapier" : "compatible"})`, async () => {
      const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "recovery-checkpoint");
      let restored: MatchSim | undefined;
      try {
        if (rapier) sim.setBallPhysicsAuthority(await createRapierBallAuthority());
        for (let i = 0; i < 120; i++) sim.step(1 / 30, 6);
        sim.applyTeamTalk("home", "motivar");
        sim.home.tactics.mentality = 0;
        const checkpoint = sim.checkpoint();
        const ticks: Array<[number, number]> = [];
        for (let i = 0; i < 36; i++) {
          ticks.push([1 / 30, 6]);
          sim.step(1 / 30, 6);
        }
        const target = { ...snapshotMatch(sim, 2), recovery: { checkpointSeq: 1, ticks } };
        restored = await recoverMatch(checkpoint, target, () => false);
        expect(restored.players).toEqual(sim.players);
        expect(restored.stats).toEqual(sim.stats);
        for (let i = 0; i < 60; i++) {
          sim.step(1 / 30, 6);
          restored.step(1 / 30, 6);
        }
        expect(restored.players).toEqual(sim.players);
        expect(restored.ball).toEqual(sim.ball);
        expect(restored.events).toEqual(sim.events);
      } finally {
        sim.dispose();
        restored?.dispose();
      }
    });
  it("replays contact-physics revision 2 with an unchanged continuation and RNG journal", async () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "contact-v2-recovery", {
      rulesRevision: 2,
      contactPhysicsRevision: 2,
    });
    let restored: MatchSim | undefined;
    try {
      for (let tick = 0; tick < 70; tick++) sim.step(1 / 30, 6);
      const checkpoint = sim.checkpoint();
      const ticks: Array<[number, number]> = [];
      for (let tick = 0; tick < 45; tick++) {
        ticks.push([1 / 30, 6]);
        sim.step(1 / 30, 6);
      }
      const confirmed = { ...snapshotMatch(sim, 5), recovery: { checkpointSeq: 1, ticks } };
      restored = await recoverMatch(checkpoint, confirmed, () => false);
      expect(restored.contactPhysicsRevision).toBe(2);
      expect(restored.executionContract()).toEqual(sim.executionContract());
      expect(restored.checkpoint()).toEqual(sim.checkpoint());
      for (let tick = 0; tick < 90; tick++) {
        sim.step(1 / 30, 6);
        restored.step(1 / 30, 6);
      }
      expect(restored.checkpoint()).toEqual(sim.checkpoint());
    } finally {
      sim.dispose();
      restored?.dispose();
    }
  });

  it("rejects a snapshot with unchanged positions but tampered velocity", async () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "recovery-velocity");
    try {
      for (let tick = 0; tick < 15; tick++) sim.step(1 / 30, 6);
      const checkpoint = sim.checkpoint();
      const snapshot = snapshotMatch(sim, 3);
      snapshot.players[0]!.vx += 0.25;
      await expect(
        recoverMatch(
          checkpoint,
          { ...snapshot, recovery: { checkpointSeq: 1, ticks: [] } },
          () => false,
        ),
      ).rejects.toThrow(/confirmed/);
      expect(sim.checkpoint()).toEqual(checkpoint);
    } finally {
      sim.dispose();
    }
  });

  it("rejects non-finite values in confirmed clock and movement data", async () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "recovery-nonfinite");
    try {
      for (let tick = 0; tick < 15; tick++) sim.step(1 / 30, 6);
      const checkpoint = sim.checkpoint();
      const original = snapshotMatch(sim, 3);
      const corruptions: Array<(snapshot: typeof original, value: number) => void> = [
        (snapshot, value) => {
          snapshot.time = value;
        },
        (snapshot, value) => {
          snapshot.players[0]!.x = value;
        },
        (snapshot, value) => {
          snapshot.players[0]!.z = value;
        },
        (snapshot, value) => {
          snapshot.players[0]!.vx = value;
        },
        (snapshot, value) => {
          snapshot.players[0]!.vz = value;
        },
        (snapshot, value) => {
          snapshot.ball.x = value;
        },
        (snapshot, value) => {
          snapshot.ball.z = value;
        },
        (snapshot, value) => {
          snapshot.ball.vx = value;
        },
        (snapshot, value) => {
          snapshot.ball.vz = value;
        },
        (snapshot, value) => {
          snapshot.ball.height = value;
        },
      ];
      for (const corrupt of corruptions) {
        for (const value of [NaN, Infinity, -Infinity]) {
          const snapshot = structuredClone(original);
          corrupt(snapshot, value);
          await expect(
            recoverMatch(
              checkpoint,
              { ...snapshot, recovery: { checkpointSeq: 1, ticks: [] } },
              () => false,
            ),
          ).rejects.toThrow(/confirmed/);
        }
      }
      expect(sim.checkpoint()).toEqual(checkpoint);
    } finally {
      sim.dispose();
    }
  });

  it("rejects divergence instead of restarting the score", async () => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "recovery-failure");
    try {
      const checkpoint = sim.checkpoint();
      const target = {
        ...snapshotMatch(sim, 1),
        time: 20,
        recovery: { checkpointSeq: 1, ticks: [] },
      };
      await expect(recoverMatch(checkpoint, target, () => false)).rejects.toThrow(/confirmed/);
    } finally {
      sim.dispose();
    }
  });
});

it.each([false, true])(
  "restores the v3 execution contract and complete checkpoint (Rapier=%s)",
  async (rapier) => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "v3-recovery-expanded", {
      rulesRevision: 2,
      contactPhysicsRevision: 3,
      weather: "rain",
    });
    let restored: MatchSim | undefined;
    try {
      if (rapier) sim.setBallPhysicsAuthority(await createRapierBallAuthority());
      for (let i = 0; i < 240; i++) sim.step(1 / 30, 6);
      const checkpoint = sim.checkpoint();
      const ticks: Array<[number, number]> = [];
      for (let i = 0; i < 90; i++) {
        ticks.push([1 / 30, 6]);
        sim.step(1 / 30, 6);
      }
      restored = await recoverMatch(
        checkpoint,
        { ...snapshotMatch(sim, 5), recovery: { checkpointSeq: 1, ticks } },
        () => false,
      );
      expect(restored.contactPhysicsRevision).toBe(3);
      expect(restored.checkpoint()).toEqual(sim.checkpoint());
      for (let i = 0; i < 180; i++) {
        sim.step(1 / 30, 6);
        restored.step(1 / 30, 6);
      }
      expect(restored.checkpoint()).toEqual(sim.checkpoint());
    } finally {
      sim.dispose();
      restored?.dispose();
    }
  },
);

it.each([false, true])(
  "rejects invalid ball checkpoints atomically (Rapier=%s)",
  async (rapier) => {
    const sim = new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "v3-invalid-ball", {
      rulesRevision: 2,
      contactPhysicsRevision: 3,
    });
    try {
      if (rapier) sim.setBallPhysicsAuthority(await createRapierBallAuthority());
      for (let i = 0; i < 150; i++) sim.step(1 / 30, 6);
      const current = sim.checkpoint();
      for (const key of ["x", "z", "vx", "vz", "height"]) {
        const invalid = structuredClone(current);
        (invalid.state["ball"] as Record<string, unknown>)[key] = NaN;
        const authority = rapier ? await createRapierBallAuthority() : undefined;
        try {
          expect(() => sim.restoreCheckpoint(invalid, authority)).toThrow(/ball checkpoint/);
          expect(sim.checkpoint()).toEqual(current);
        } finally {
          authority?.dispose();
        }
      }
      for (const key of ["ballVy", "ballSpin", "restartTimer"]) {
        const invalid = structuredClone(current);
        invalid.state[key] = Infinity;
        const authority = rapier ? await createRapierBallAuthority() : undefined;
        try {
          expect(() => sim.restoreCheckpoint(invalid, authority)).toThrow(/ball checkpoint/);
          expect(sim.checkpoint()).toEqual(current);
        } finally {
          authority?.dispose();
        }
      }
    } finally {
      sim.dispose();
    }
  },
);
