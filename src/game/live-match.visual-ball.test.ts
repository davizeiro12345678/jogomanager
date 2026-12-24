import { describe, expect, it, vi } from "vitest";

import { snapshotMatch, WorkerMatchView } from "./live-match";
import { buildTeamSetup } from "./quickMatch";
import { MatchSim } from "./sim";
import { visualBallFromCanonical, type VisualBallState } from "./visual-ball";

function fixture() {
  const home = buildTeamSetup("fla");
  const away = buildTeamSetup("pal");
  return { home, away, sim: new MatchSim(home, away, "visual-ball-snapshot") };
}

describe("live visual-ball snapshots", () => {
  it("starts a recovered canonical-only view at the current ball pose", () => {
    const { home, away, sim } = fixture();
    try {
      const view = new WorkerMatchView(home, away);
      sim.ball = { x: 38, z: -14, vx: -20, vz: 2, height: 2.6, holder: null };
      const recovered = snapshotMatch(sim, 14);
      view.apply(recovered);
      expect(view.ball).toEqual(recovered.ball);
      view.renderTick(0);
      expect(view.ball).toEqual(recovered.ball);
    } finally {
      sim.dispose();
    }
  });

  it.each([3, 4] as const)(
    "places revision %i's ball and kickoff taker at the restart as soon as a goal arrives",
    (contactPhysicsRevision) => {
      const home = buildTeamSetup("fla");
      const away = buildTeamSetup("pal");
      const sim = new MatchSim(home, away, "visual-goal-restart", {
        rulesRevision: 2,
        contactPhysicsRevision,
      });
      try {
        const view = new WorkerMatchView(home, away);
        sim.ball = { x: 50, z: 2, vx: 19, vz: 0, height: 1.5, holder: null };
        view.apply(snapshotMatch(sim, 1, visualBallFromCanonical(sim.physicsBallState())));
        view.renderTick(performance.now() + 300);
        const visualPose = view.visualBall;

        sim.scoreGoal("home", null, 40, 2);
        // The event stream can arrive separately from ball and score updates.
        const restart = snapshotMatch(
          sim,
          2,
          visualBallFromCanonical(sim.physicsBallState()),
          false,
        );
        const taker = restart.players.find((player) => player.id === restart.ball.holder)!;
        view.apply(restart);
        view.renderTick(0);

        expect(view.ball).toEqual(restart.ball);
        expect(view.visualBall).toBe(visualPose);
        expect(view.visualBall).toEqual(restart.visualBall);
        expect(view.players.find((player) => player.id === taker.id)).toMatchObject({
          x: taker.x,
          z: taker.z,
        });
      } finally {
        sim.dispose();
      }
    },
  );

  it("follows revision 10's ball into the net and only then cuts to the kickoff", () => {
    const home = buildTeamSetup("fla");
    const away = buildTeamSetup("pal");
    const sim = new MatchSim(home, away, "visual-goal-net", {
      rulesRevision: 2,
      contactPhysicsRevision: 10,
    });
    const now = vi.spyOn(performance, "now");
    try {
      let clock = 1000;
      now.mockImplementation(() => clock);
      const view = new WorkerMatchView(home, away);
      sim.players.forEach((player) => (player.z = player.z < 0 ? -30 : 30));
      sim.ball = { x: 47, z: 1, vx: 26, vz: 0, height: 1, holder: null };
      sim.lastTouch = "home";
      let sequence = 0;
      let deepest = 0;
      let largestStep = 0;
      let last = sim.ball.x;
      for (let tick = 0; tick < 200 && sim.ball.holder === null; tick += 1) {
        view.apply(snapshotMatch(sim, ++sequence, visualBallFromCanonical(sim.physicsBallState())));
        for (const part of [0, 0.5, 1]) {
          view.renderTick(clock + part * 100);
          if (sequence > 1)
            largestStep = Math.max(largestStep, Math.abs(view.visualBall!.x - last));
          last = view.visualBall!.x;
          deepest = Math.max(deepest, last);
        }
        clock += 100;
        for (let i = 0; i < 3; i += 1) sim.step(1 / 30);
      }
      expect(sim.stats.home.goals).toBe(1);
      expect(deepest).toBeGreaterThan(54.2);
      // 26 m/s covers 1.3 m between half-interval frames; a snap would be metres.
      expect(largestStep).toBeLessThan(1.5);
      expect(sim.ball.holder).not.toBeNull();
      const restart = snapshotMatch(
        sim,
        ++sequence,
        visualBallFromCanonical(sim.physicsBallState()),
      );
      view.apply(restart);
      view.renderTick(clock);
      expect(view.visualBall!.x).toBeCloseTo(restart.visualBall!.x, 6);
    } finally {
      now.mockRestore();
      sim.dispose();
    }
  });

  it("recognizes a halftime kickoff without a change in the score", () => {
    const { home, away, sim } = fixture();
    try {
      const view = new WorkerMatchView(home, away);
      sim.phase = "half";
      sim.ball = { x: -31, z: 7, vx: 0, vz: 0, height: 0.12, holder: null };
      view.apply(snapshotMatch(sim, 1));
      view.renderTick(performance.now() + 300);
      sim.step(1 / 30);
      expect(sim.phase).toBe("second");
      const restart = snapshotMatch(sim, 2);
      view.apply(restart);
      view.renderTick(0);
      expect(view.ball).toEqual(restart.ball);
    } finally {
      sim.dispose();
    }
  });

  it("serializes an optional visual pose without mutating the canonical match ball", () => {
    const { sim } = fixture();
    const canonicalBefore = { ...sim.ball };
    const visual = Object.freeze({
      x: 4.2,
      z: -1.6,
      height: 1.35,
      vx: 8.4,
      vy: 2.1,
      vz: -0.7,
      spin: 3.3,
    }) as VisualBallState;

    const snapshot = snapshotMatch(sim, 7, visual);

    expect(snapshot.visualBall).toEqual(visual);
    expect(snapshot.visualBall).not.toBe(visual);
    expect(sim.ball).toEqual(canonicalBefore);
  });

  it("supports event-sparse worker snapshots without clearing the consumer event history", () => {
    const { home, away, sim } = fixture();
    const view = new WorkerMatchView(home, away);
    const full = snapshotMatch(sim, 1);
    const sparse = snapshotMatch(sim, 2, undefined, false);

    expect(sparse.events).toBeUndefined();
    expect(sparse.eventSeq).toBe(full.eventSeq);
    view.apply(full);
    view.apply(sparse);
    expect(view.events).toEqual(full.events);
    // A sparse packet announces a newer sequence but supplies no history.
    // The subsequent full packet must still be applied at that sequence.
    view.apply({ ...sparse, seq: 3, eventSeq: full.eventSeq + 1 });
    const recovered = { ...full, seq: 4, eventSeq: full.eventSeq + 1, events: [...full.events!] };
    view.apply(recovered);
    expect(view.eventSeq).toBe(recovered.eventSeq);
    expect(view.events).toEqual(recovered.events);
  });

  it("interpolates the visual pose when present and falls back to the canonical ball when absent", () => {
    const { home, away, sim } = fixture();
    const view = new WorkerMatchView(home, away);
    const visual: VisualBallState = {
      x: 10,
      z: 2,
      height: 0.8,
      vx: 6,
      vy: 1,
      vz: -2,
      spin: 2,
    };

    view.apply(snapshotMatch(sim, 1, visual));
    view.renderTick(performance.now() + 300);
    expect(view.visualBall).toMatchObject(visual);

    sim.step(1 / 30);
    view.apply(snapshotMatch(sim, 2));
    expect(view.visualBall).toBeUndefined();
    // WorkerMatchView adapts to snapshot intervals up to 250 ms. Allow that
    // complete interval even when a slower machine spends time in sim.step.
    view.renderTick(performance.now() + 300);
    expect(view.ball).toMatchObject(sim.ball);
  });

  it("does not interpolate across player identity changes", () => {
    const { home, away, sim } = fixture();
    const view = new WorkerMatchView(home, away);
    view.apply(snapshotMatch(sim, 1));
    const replacementSnapshot = snapshotMatch(sim, 2);
    const replacement = replacementSnapshot.players[0]!;
    replacement.id = "replacement-player";
    replacement.x += 6;
    replacement.z -= 4;

    view.apply(replacementSnapshot);
    view.renderTick(performance.now());

    expect(view.players[0]).toMatchObject({
      id: replacement.id,
      x: replacement.x,
      z: replacement.z,
    });
  });

  it("keeps the visual pose object stable across sequential Rapier snapshots", () => {
    const { home, away, sim } = fixture();
    const view = new WorkerMatchView(home, away);
    view.apply(
      snapshotMatch(sim, 1, {
        x: 2,
        z: 1,
        height: 0.3,
        vx: 4,
        vy: 0.5,
        vz: -1,
        spin: 1,
      }),
    );
    const firstPose = view.visualBall;

    view.apply(
      snapshotMatch(sim, 2, {
        x: 4,
        z: -2,
        height: 0.75,
        vx: 6,
        vy: 1.2,
        vz: 0.4,
        spin: 2.5,
      }),
    );

    expect(view.visualBall).toBe(firstPose);
    expect(view.visualBall).toMatchObject({
      x: 2,
      z: 1,
      height: 0.3,
      vx: 6,
      vy: 1.2,
      vz: 0.4,
      spin: 2.5,
    });
    view.renderTick(performance.now() + 300);
    expect(view.visualBall).toMatchObject({ x: 4, z: -2, height: 0.75, vx: 6, vy: 1.2, spin: 2.5 });
    expect(view.visualBall?.vz).toBeCloseTo(0.4, 8);
  });
});

it("ignores a non-finite render clock and resumes with finite poses", () => {
  const { home, away, sim } = fixture();
  const view = new WorkerMatchView(home, away);
  try {
    view.apply(snapshotMatch(sim, 1));
    view.renderTick(performance.now() + 300);
    const before = view.players.map((p) => [p.x, p.z]);
    const ball = { ...view.ball };
    view.renderTick(NaN);
    expect(view.players.map((p) => [p.x, p.z])).toEqual(before);
    expect(view.ball).toEqual(ball);
    view.renderTick(performance.now() + 300);
    expect(view.players.map((p) => [p.x, p.z])).toEqual(before);
  } finally {
    sim.dispose();
  }
});

describe("set-piece presentation cut", () => {
  it.each(["corner", "goalKick", "directFK", "indirectFK", "throwIn", "penalty"] as const)(
    "presents %s at its staged placement, not halfway across the old field pose",
    (kind) => {
      const home = buildTeamSetup("fla");
      const away = buildTeamSetup("pal");
      const sim = new MatchSim(home, away, "visual-set-piece", { rulesRevision: 2 });
      try {
        const view = new WorkerMatchView(home, away);
        const source = { x: 18, z: -12, vx: 7, vz: 2, height: 0.9, holder: null };
        sim.ball = { ...source };
        if (kind === "goalKick") {
          const goalkeeper = sim.players.find((p) => p.side === "home" && p.pos === "GK")!;
          goalkeeper.x = -38;
          goalkeeper.z = 6;
        }
        view.apply(snapshotMatch(sim, 1, visualBallFromCanonical(sim.physicsBallState()), false));
        view.renderTick(performance.now() + 300);

        if (kind === "corner") sim.setupCorner("home");
        else if (kind === "goalKick") sim.scheduleRestart("home");
        else if (kind === "directFK") sim.setupDirectFK("home", 34, -9);
        else if (kind === "penalty") sim.setupPenalty("home");
        else {
          sim.ball.height = 0.12;
          if (kind === "throwIn") sim.ball.z = 33;
          sim.restartFor("home", kind);
        }
        const next = snapshotMatch(sim, 2, visualBallFromCanonical(sim.physicsBallState()), false);
        expect(next.events).toBeUndefined();

        view.apply(next);
        view.renderTick(0);
        expect(view.restartCameraCut).toBe(1);
        expect(view.ball).toEqual(next.ball);
        expect(view.visualBall).toEqual(next.visualBall);
        next.players.forEach(({ x, z }, index) => {
          expect(view.players[index]!.x).toBeCloseTo(x, 10);
          expect(view.players[index]!.z).toBeCloseTo(z, 10);
        });

        // The same ground pose is a held set piece, not another relocation.
        view.apply({ ...next, seq: 3 });
        expect(view.restartCameraCut).toBe(1);
        const play = snapshotMatch(sim, 4, undefined, false);
        play.ball.x += 2;
        play.ball.vx = 22;
        play.players[1]!.x += 1;
        view.apply(play);
        view.renderTick(0);
        expect(view.restartCameraCut).toBe(1);
        expect(view.ball.x).toBe(next.ball.x);
        expect(view.players[1]!.x).toBe(next.players[1]!.x);
        view.renderTick(performance.now() + 300);
        expect(view.ball.x).toBe(play.ball.x);
        expect(view.players[1]!.x).toBe(play.players[1]!.x);
      } finally {
        sim.dispose();
      }
    },
  );

  it("does not treat live keeper collection as a goal-kick cut", () => {
    const home = buildTeamSetup("fla");
    const away = buildTeamSetup("pal");
    const sim = new MatchSim(home, away, "collector", { rulesRevision: 2 });
    try {
      const view = new WorkerMatchView(home, away);
      view.apply(snapshotMatch(sim, 1, undefined, false));
      sim.scheduleRestart("home", "keeperControl");
      view.apply(snapshotMatch(sim, 2, undefined, false));
      expect(view.restartCameraCut).toBe(0);
    } finally {
      sim.dispose();
    }
  });
});
