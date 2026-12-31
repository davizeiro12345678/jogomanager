import { describe, expect, it, vi } from "vitest";
import { finishOrDispose, runBuildInSlices } from "./build-slices";
import { finishBuild, type BuildSteps } from "./build-steps";
import { lookFor, proportionsFor } from "./player-model";
import { playerMaterials } from "./player-materials";
import { buildRigSkin, rigSkinSteps } from "./rig-skin";

type Run = (window: { didTimeout: boolean; timeRemaining: () => number }) => void;

function manualSchedule() {
  const queue: Run[] = [];
  return {
    queue,
    schedule: (run: Run) => {
      queue.push(run);
      return () => void queue.splice(queue.indexOf(run), 1);
    },
    tick(remaining: number[], didTimeout = false) {
      queue.shift()?.({ didTimeout, timeRemaining: () => remaining.shift() ?? 0 });
    },
  };
}

function* count(to: number, log: number[], onEnd = () => undefined): BuildSteps<number> {
  try {
    for (let i = 0; i < to; i++) {
      log.push(i);
      yield;
    }
    return to;
  } finally {
    onEnd();
  }
}

describe("pausable builds", () => {
  it("stops a slice when idle time runs out and resumes on the next one", () => {
    const { queue, schedule, tick } = manualSchedule();
    const log: number[] = [];
    const done = vi.fn();
    runBuildInSlices(count(4, log), done, vi.fn(), { schedule });
    expect(log).toEqual([]);
    tick([9, 2]);
    expect(log).toEqual([0, 1]);
    // A timed-out callback has no spare time, so it advances exactly once.
    tick([50, 50], true);
    expect(log).toEqual([0, 1, 2]);
    tick([9, 9, 9]);
    expect(done).toHaveBeenCalledExactlyOnceWith(4);
    expect(queue).toHaveLength(0);
  });

  it("cancels without delivering a result and still runs cleanup", () => {
    const { queue, schedule, tick } = manualSchedule();
    const done = vi.fn();
    const cleanup = vi.fn();
    const cancel = runBuildInSlices(count(5, [], cleanup), done, vi.fn(), { schedule });
    tick([1]);
    cancel();
    cancel();
    expect(queue).toHaveLength(0);
    expect(cleanup).toHaveBeenCalledOnce();
    expect(done).not.toHaveBeenCalled();
  });

  it("reports a failing step once instead of retrying it", () => {
    const { queue, schedule, tick } = manualSchedule();
    const onError = vi.fn();
    const failure = new Error("geometry");
    runBuildInSlices(
      // eslint-disable-next-line require-yield
      (function* (): BuildSteps<number> {
        throw failure;
      })(),
      vi.fn(),
      onError,
      { schedule },
    );
    tick([9]);
    expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
    expect(queue).toHaveLength(0);
  });

  it("builds the same athlete in slices as in one call", () => {
    const look = lookFor("sliced", "MF", false);
    const P = proportionsFor(look);
    const kit = {
      base: "#0a8f3c",
      shorts: "#101418",
      socks: "#0a8f3c",
      detail: "#f5f5f2",
      pattern: "solid",
    } as never;
    const mats = playerMaterials(look, kit, null, "alta");
    const ctx = {
      P,
      look,
      segs: { radial: 12, cap: 4 },
      hi: true,
      mats,
      jerseyInk: "#f5f5f2",
      handR: P.handR,
      handMat: mats.skin,
    };
    const whole = buildRigSkin(ctx, [1, 0, 2]);
    const steps = rigSkinSteps(ctx, [1, 0, 2]);
    let pauses = 0;
    let sliced = steps.next();
    while (!sliced.done) {
      pauses++;
      sliced = steps.next();
    }
    expect(pauses).toBeGreaterThan(40);
    expect(sliced.value.all).toHaveLength(whole.all.length);
    sliced.value.all.forEach((group, index) => {
      const expected = whole.all[index]!.geometry;
      expect(Object.keys(group.geometry.attributes)).toEqual(Object.keys(expected.attributes));
      expect(group.geometry.getAttribute("position").array).toEqual(
        expected.getAttribute("position").array,
      );
      expect(group.geometry.getAttribute("skinIndex").array).toEqual(
        expected.getAttribute("skinIndex").array,
      );
    });
    expect(finishBuild(count(3, []))).toBe(3);
    whole.dispose();
    sliced.value.dispose();
  });
});

describe("a build that ends without an owner", () => {
  function* resource(dispose: () => void): BuildSteps<{ dispose: () => void }> {
    yield;
    return { dispose };
  }

  it("frees the resource when it is cancelled at the last pause", () => {
    const dispose = vi.fn();
    const steps = finishOrDispose(resource(dispose), vi.fn());
    steps.next();
    steps.next();
    steps.return(undefined as never);
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it("frees it when the finish fails, and leaves it alone when handed over", () => {
    const broken = vi.fn();
    expect(() =>
      finishBuild(
        finishOrDispose(resource(broken), () => {
          throw new Error("cloth");
        }),
      ),
    ).toThrow("cloth");
    expect(broken).toHaveBeenCalledTimes(1);
    const kept = vi.fn();
    expect(finishBuild(finishOrDispose(resource(kept), vi.fn())).dispose).toBe(kept);
    expect(kept).not.toHaveBeenCalled();
  });
});
