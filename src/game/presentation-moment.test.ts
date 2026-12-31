import { describe, expect, it } from "vitest";

import { AMBIENT_SECONDS, selectClip, type SelectCtx } from "./animation";
import { REST_SECONDS } from "./animation-extra4";
import { actionMoment, clipAge, presentationTime } from "./presentation-moment";
import { LIVE_MATCH_CLOCK_SCALE } from "./sim-contracts";

const resting: SelectCtx = {
  isGK: false,
  action: null,
  speed: 0,
  hasBall: false,
  ballDist: 40,
  stamina: 90,
  defending: false,
  stopped: true,
  seed: 41,
  time: 0,
};

describe("presentation moment", () => {
  it("keeps one variant for a whole action while the live match clock runs six times faster", () => {
    for (const [action, length] of [
      ["protest", 1.4],
      ["dejected", 4.4],
      ["save", 0.9],
      ["celebrate", 2],
      ["kneeSlide", 2.6],
      ["hug", 3],
    ] as const)
      for (let seed = 0; seed < 40; seed++) {
        const sim = {};
        const shown = new Set<string>();
        for (let real = 0; real < length; real += 0.1) {
          const actionT = length - real;
          const time = 1200 + real * LIVE_MATCH_CLOCK_SCALE;
          const actionSeed = actionMoment(sim, "p", action, actionT, time)!;
          shown.add(
            selectClip({
              ...resting,
              seed,
              action,
              actionT,
              actionDur: length,
              actionSeed,
              time: 80 + real,
            }),
          );
        }
        expect(shown.size, `${action} ${seed}`).toBe(1);
      }
  });

  it("draws again for the next action and shares the draw of a group", () => {
    const sim = {};
    const first = actionMoment(sim, "a", "hug", 2, 100);
    expect(actionMoment(sim, "b", "hug", 2, 100)).toBe(first);
    expect(actionMoment(sim, "a", "hug", 1.2, 104.8)).toBe(first);
    expect(actionMoment(sim, "a", null, 0, 112)).toBeUndefined();
    expect(actionMoment(sim, "a", "hug", 2, 130)).not.toBe(first);
    const second = actionMoment(sim, "a", "hug", 1, 136);
    expect(actionMoment(sim, "a", "hug", 1.9, 160)).not.toBe(second);
  });

  it("lets a resting athlete finish the gesture before the next one", () => {
    expect(REST_SECONDS).toBeLessThan(AMBIENT_SECONDS);
    const sim = {};
    const lengths: number[] = [];
    let clip = "";
    let age = 0;
    for (let now = 0; now < 60; now += 1 / 60) {
      const next = selectClip({ ...resting, time: now });
      const seconds = clipAge(sim, "p", next, now);
      if (next !== clip) {
        expect(seconds).toBe(0);
        lengths.push(age);
      } else expect(seconds - age).toBeLessThan(0.02);
      age = seconds;
      clip = next;
    }
    // The first rest is cut by wherever the athlete's own cycle started.
    const whole = lengths.slice(2);
    expect(whole.length).toBeGreaterThan(5);
    expect(Math.min(...whole)).toBeGreaterThan(REST_SECONDS);
    expect(clipAge(sim, "p", clip, Number.NaN)).toBe(0);
    expect(clipAge(sim, "p", clip, 3)).toBe(0);
  });

  it("holds the gesture through a pause that restarts the render clock", () => {
    const sim = {};
    for (let elapsed = 0; elapsed <= 41; elapsed += 1 / 60) presentationTime(sim, elapsed, true);
    const seeds = Array.from({ length: 97 }, (_, seed) => seed);
    const poses = (time: number) =>
      seeds.map((seed) => {
        const clip = selectClip({ ...resting, seed, time });
        return [clip, clipAge(sim, `p${seed}`, clip, time)] as const;
      });
    const before = poses(presentationTime(sim, 41, true));
    // Pause: the clock starts again and frames come on demand for eight seconds.
    let paused = before;
    for (let elapsed = 0; elapsed < 8; elapsed += 1 / 30)
      paused = poses(presentationTime(sim, elapsed, false));
    expect(paused).toEqual(before);
    // Resume: once more from zero, and the gesture goes on from where it was.
    const first = presentationTime(sim, 0, true);
    expect(poses(first)).toEqual(before);
    expect(presentationTime(sim, 1 / 60, true) - first).toBeCloseTo(1 / 60, 9);
    // The second body of the same frame reads the same second.
    expect(presentationTime(sim, 1 / 60, true)).toBe(presentationTime(sim, 1 / 60, true));
    // A tab that slept does not skip a whole gesture.
    const awake = presentationTime(sim, 1 / 60, true);
    expect(presentationTime(sim, 30, true) - awake).toBeCloseTo(0.1, 9);
  });
});
