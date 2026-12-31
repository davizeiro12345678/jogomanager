import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createOutputSwitch, EFFECTS_GRACE_MS, type OutputSwitchHost } from "./output-switch";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((ok, fail) => {
    resolve = ok;
    reject = fail;
  });
  return { promise, resolve, reject };
}

/** Records the order of everything the switch asks for. */
function harness(startsHeld = true, preparesPlainStart = false) {
  const log: string[] = [];
  const chunk = deferred<string>();
  let preparation = deferred<void>();
  const host: OutputSwitchHost<string> = {
    load: () => chunk.promise,
    prepare: (output, held) => {
      log.push(`prepare ${output}${held ? " held" : ""}`);
      preparation = deferred<void>();
      return preparation.promise;
    },
    compose: (composed) => void log.push(composed ? "compose" : "canvas"),
    show: (effects) => void log.push(`show ${effects}`),
    release: () => void log.push("release"),
  };
  const output = createOutputSwitch(host, startsHeld, preparesPlainStart);
  const set = (enabled: boolean) => {
    const abort = new AbortController();
    void output.set(enabled, abort.signal);
    return abort;
  };
  const prepared = async () => {
    // A download that already ended is handled before its preparation is.
    await vi.advanceTimersByTimeAsync(0);
    preparation.resolve();
    await vi.advanceTimersByTimeAsync(0);
  };
  const fails = async () => {
    preparation.reject(new Error("context lost"));
    await vi.advanceTimersByTimeAsync(0);
  };
  return { log, chunk, set, prepared, fails };
}

describe("switching the match output", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("shows the effects as the first picture of a held match", async () => {
    const { log, chunk, set, prepared } = harness();
    set(true);
    chunk.resolve("effects");
    await prepared();
    await vi.advanceTimersByTimeAsync(EFFECTS_GRACE_MS * 2);
    expect(log).toEqual(["compose", "prepare composed held", "show effects"]);
  });

  it("draws without effects when their download stalls, and adds them when it ends", async () => {
    const { log, chunk, set, prepared } = harness();
    set(true);
    await prepared();
    expect(log).not.toContain("release");
    await vi.advanceTimersByTimeAsync(EFFECTS_GRACE_MS);
    expect(log.slice(2)).toEqual(["canvas", "release"]);
    chunk.resolve("effects");
    await vi.advanceTimersByTimeAsync(0);
    await prepared();
    expect(log.slice(4)).toEqual(["compose", "prepare composed", "show effects"]);
  });

  it("keeps the match playable when the effects cannot be downloaded", async () => {
    const { log, chunk, set, prepared } = harness();
    set(true);
    chunk.reject(new Error("offline"));
    await prepared();
    expect(log.slice(2)).toEqual(["canvas", "release"]);
  });

  it("still draws when preparing the programs fails", async () => {
    const { log, chunk, set, fails } = harness();
    set(true);
    await fails();
    await vi.advanceTimersByTimeAsync(EFFECTS_GRACE_MS);
    expect(log.slice(2)).toEqual(["canvas", "release"]);
    chunk.resolve("effects");
    await vi.advanceTimersByTimeAsync(0);
    await fails();
    expect(log.at(-1)).toBe("show effects");
  });

  it("keeps a running match on the canvas while the effects download", async () => {
    const { log, chunk, set, prepared } = harness(false);
    set(true);
    await vi.advanceTimersByTimeAsync(EFFECTS_GRACE_MS * 2);
    expect(log).toEqual([]);
    chunk.resolve("effects");
    await prepared();
    expect(log).toEqual(["compose", "prepare composed", "show effects"]);
  });

  it("prepares the canvas before the effects leave a running match", async () => {
    const { log, chunk, set, prepared } = harness(false);
    const first = set(true);
    chunk.resolve("effects");
    await prepared();
    log.length = 0;
    first.abort();
    set(false);
    expect(log).toEqual(["prepare canvas"]);
    await prepared();
    expect(log).toEqual(["prepare canvas", "canvas", "show null"]);
  });

  it("keeps the effects when they are wanted again before leaving", async () => {
    const { log, chunk, set, prepared } = harness(false);
    const first = set(true);
    chunk.resolve("effects");
    await prepared();
    log.length = 0;
    first.abort();
    const leaving = set(false);
    leaving.abort();
    set(true);
    await prepared();
    expect(log).toEqual(["prepare canvas"]);
  });

  it("releases a held match when effects are turned off while it prepares", async () => {
    const { log, chunk, set, prepared } = harness();
    set(true).abort();
    set(false);
    chunk.resolve("effects");
    await prepared();
    expect(log.slice(2)).toEqual(["canvas", "release"]);
  });

  it("prepares the canvas before the first picture of a scene without effects", async () => {
    const { log, set, prepared } = harness(true, true);
    set(false);
    expect(log).toEqual(["canvas", "prepare canvas held"]);
    await prepared();
    expect(log.at(-1)).toBe("release");
  });

  it("prepares the canvas too when the effects of a held scene cannot be downloaded", async () => {
    const { log, chunk, set, prepared } = harness(true, true);
    set(true);
    chunk.reject(new Error("offline"));
    await prepared();
    expect(log).toEqual(["compose", "prepare composed held", "canvas", "prepare canvas held"]);
    await prepared();
    expect(log.at(-1)).toBe("release");
  });

  it("finishes the plain picture before preparing effects that arrive late", async () => {
    const { log, chunk, set, prepared } = harness(true, true);
    set(true);
    await prepared();
    await vi.advanceTimersByTimeAsync(EFFECTS_GRACE_MS);
    chunk.resolve("lens");
    await vi.advanceTimersByTimeAsync(0);
    expect(log.at(-1)).toBe("prepare canvas held");
    await prepared();
    expect(log.slice(-3)).toEqual(["release", "compose", "prepare composed"]);
    await prepared();
    expect(log.at(-1)).toBe("show lens");
  });
});
