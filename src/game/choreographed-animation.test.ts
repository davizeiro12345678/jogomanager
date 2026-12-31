import { describe, expect, it } from "vitest";
import { AMBIENT_SECONDS, getClip, selectClip, type SelectCtx } from "./animation";
import { emptyPose, JOINTS } from "./animation-core";
import { EXTRA4_CLIPS, REST_SECONDS } from "./animation-extra4";
import { gaitPoseAt } from "./gait-kinematics";
import { clampPoseAnatomy } from "./ground-contact";
import { poseSequence, squat, STANDING } from "./pose-sequence";
import { getAnnotatedClip } from "./register-animations";
import { applyRunGesture, runGestureFor, type RunGesture } from "./run-gestures";

const LEG = { thigh: 0.43, shin: 0.43 };
const names = Object.keys(EXTRA4_CLIPS) as (keyof typeof EXTRA4_CLIPS)[];
const context: SelectCtx = {
  isGK: false,
  action: null,
  speed: 0,
  hasBall: false,
  ballDist: 40,
  stamina: 90,
  defending: false,
  stopped: false,
  seed: 0,
  time: 0,
};

describe("pose sequences", () => {
  it("starts and ends exactly on its keys and survives a broken clock", () => {
    const sample = poseSequence([
      { at: 0, pose: {} },
      { at: 0.5, pose: { armLPitch: -2 } },
      { at: 1, pose: { armLPitch: -1, elbowL: -1.4 } },
    ]);
    expect(sample(0).armLPitch).toBe(STANDING.armLPitch);
    expect(sample(1).armLPitch).toBeCloseTo(-1, 9);
    expect(sample(1).elbowL).toBeCloseTo(-1.4, 9);
    expect(sample(Number.NaN)).toEqual(sample(0));
    expect(sample(4)).toEqual(sample(1));
  });

  it("lets the forearm arrive after the upper arm", () => {
    const sample = poseSequence([
      { at: 0, pose: { armLPitch: 0, elbowL: 0 } },
      { at: 1, pose: { armLPitch: -1, elbowL: -1 } },
    ]);
    expect(sample(0.5).armLPitch).toBeLessThan(sample(0.5).elbowL);
  });

  it("keeps both soles flat while the legs bend", () => {
    const pose = squat(0.6);
    expect(pose.legLPitch! - pose.kneeL! + pose.ankleL!).toBeCloseTo(0, 9);
  });
});

describe("choreographed clips", () => {
  it("are registered, finite and inside the anatomical limits", () => {
    expect(names.length).toBeGreaterThanOrEqual(20);
    for (const name of names) {
      expect(getAnnotatedClip(name), name).toBeDefined();
      for (const seed of [0, 12, 96])
        for (let i = 0; i <= 60; i++) {
          const u = i / 60;
          const pose = getClip(name)({ t: u * 4.5, u, speed: 0, stride: 0, seed });
          const clamped = clampPoseAnatomy({ ...pose });
          for (const joint of JOINTS)
            expect(clamped[joint], `${name} ${joint} ${u}`).toBeCloseTo(pose[joint], 9);
        }
    }
  });

  it("never jump between two frames at 60 frames per second", () => {
    for (const name of names) {
      let previous = getClip(name)({ t: 0, u: 0, speed: 0, stride: 0, seed: 12 });
      for (let frame = 1; frame <= 4.5 * 60; frame++) {
        const t = frame / 60;
        const pose = getClip(name)({ t, u: t / 4.5, speed: 0, stride: 0, seed: 12 });
        for (const joint of JOINTS)
          expect(Math.abs(pose[joint] - previous[joint]), `${name} ${joint} ${t}`).toBeLessThan(
            0.42,
          );
        previous = pose;
      }
    }
  });

  it("finish a rest before the athlete changes to the next one", () => {
    expect(REST_SECONDS).toBeLessThan(AMBIENT_SECONDS - 0.5);
    for (const name of names.filter((n) => n.startsWith("rest"))) {
      const pose = getClip(name)({ t: REST_SECONDS + 1, u: 0, speed: 0, stride: 0, seed: 0 });
      expect(Math.abs(pose.legLPitch), name).toBeLessThan(0.12);
      expect(Math.abs(pose.armLPitch), name).toBeLessThan(0.12);
    }
  });

  it("gives the conceding side different reactions and the huddle a shared one", () => {
    const reactions = new Set<string>();
    const hugs = new Set<string>();
    for (let seed = 0; seed < 11; seed++) {
      reactions.add(selectClip({ ...context, action: "dejected", actionSeed: 3, seed }));
      hugs.add(selectClip({ ...context, action: "hug", actionSeed: 3, seed }));
    }
    expect(reactions.size).toBeGreaterThan(2);
    expect(hugs.size).toBe(1);
  });

  it("does not change every resting player on the same frame", () => {
    const changes = new Map<number, number>();
    for (let seed = 0; seed < 20; seed++) {
      let clip = selectClip({ ...context, seed: seed * 4 });
      for (let frame = 1; frame < 360; frame++) {
        const next = selectClip({ ...context, seed: seed * 4, time: frame / 60 });
        if (next !== clip) changes.set(frame, (changes.get(frame) ?? 0) + 1);
        clip = next;
      }
    }
    expect(Math.max(...changes.values())).toBeLessThan(4);
  });
});

describe("gestures on the run", () => {
  const input = {
    seed: 41,
    time: 0,
    speed: 5,
    ballDistance: 18,
    attacking: true,
    eligible: true,
  };
  const run = (seed: number, seconds: number, change?: (time: number) => object) => {
    const owner = {};
    const seen: { time: number; weight: number; kind: string }[] = [];
    for (let frame = 0; frame <= seconds * 60; frame++) {
      const time = frame / 60;
      const g = runGestureFor(owner, "a", { ...input, seed, time, ...change?.(time) });
      seen.push({ time, weight: g?.weight ?? 0, kind: g?.kind ?? "" });
    }
    return seen;
  };

  it("are occasional, repeatable and eased in and out", () => {
    let active = 0;
    let total = 0;
    for (let seed = 1; seed < 30; seed++) {
      const seen = run(seed, 30);
      expect(run(seed, 30)).toEqual(seen);
      for (let i = 1; i < seen.length; i++) {
        expect(Math.abs(seen[i]!.weight - seen[i - 1]!.weight)).toBeLessThan(0.13);
        total++;
        if (seen[i]!.weight > 0) active++;
      }
    }
    expect(active / total).toBeGreaterThan(0.03);
    expect(active / total).toBeLessThan(0.16);
  });

  it("fade when the player receives the ball instead of vanishing", () => {
    const seed = [...Array(60).keys()].find((s) => run(s, 12).some((g) => g.weight === 1))!;
    const start = run(seed, 12).find((g) => g.weight === 1)!.time;
    const seen = run(seed, 12, (time) => ({ eligible: time <= start }));
    const after = seen.filter((g) => g.time > start);
    expect(after[0]!.weight).toBeGreaterThan(0.8);
    expect(after.find((g) => g.time > start + 0.3)!.weight).toBe(0);
  });

  it("leave the legs alone and keep the hands under the shoulders", () => {
    for (const kind of ["call", "point", "scan", "mark"] as const)
      for (const side of [1, -1] as const)
        for (let phase = 0; phase < 6.2; phase += 0.3)
          for (const age of [0, 0.15, 0.4, 0.8, 1.3]) {
            const gait = gaitPoseAt(phase, 5.5, LEG).pose;
            const pose = Object.assign(emptyPose(), gait);
            const gesture: RunGesture = { kind, side, weight: 1, age };
            applyRunGesture(pose, gesture);
            for (const joint of ["legLPitch", "legRPitch", "kneeL", "kneeR", "ankleL"] as const)
              expect(pose[joint]).toBe(gait[joint]);
            for (const s of ["L", "R"] as const) {
              const pitch = pose[`arm${s}Pitch`];
              const drop =
                0.3 * Math.cos(pitch) * Math.cos(pose[`arm${s}Roll`]) +
                0.26 * Math.cos(pitch + pose[`elbow${s}`]);
              expect(drop, `${kind} ${s} ${phase} ${age}`).toBeGreaterThan(0.03);
            }
          }
  });
});

describe("stride", () => {
  it("does not nod the trunk differently on each foot", () => {
    for (const speed of [1.5, 5, 8])
      for (let phase = 0; phase < Math.PI; phase += 0.2)
        expect(gaitPoseAt(phase, speed, LEG).pose.chest).toBeCloseTo(
          gaitPoseAt(phase + Math.PI, speed, LEG).pose.chest,
          9,
        );
  });

  it("runs taller now that the heel leaves the turf before the toe", () => {
    // Hip height over a straight leg; the old stride sank 0.139 m at a sprint.
    let lowest = 0;
    for (let phase = 0; phase < Math.PI * 2; phase += 0.05)
      lowest = Math.min(lowest, gaitPoseAt(phase, 7.5, LEG).pose.hipY);
    expect(lowest).toBeGreaterThan(-0.125);
    const duty = 0.26;
    const toeOff = gaitPoseAt(duty * Math.PI * 2 - 1e-6, 7.5, LEG).pose;
    // Sole angle: positive points the toe at the turf while the heel is up.
    expect(toeOff.legLPitch - toeOff.kneeL + toeOff.ankleL).toBeGreaterThan(0.5);
  });
});
