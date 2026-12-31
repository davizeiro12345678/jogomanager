import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { catchUpPace, kickoffTime } from "./match-clock";

const minutes = (value: number) => value * 60_000;
const at = Date.parse("2026-12-30T20:00:00.000Z");
const room = { id: "room", updated_at: new Date(at).toISOString() };

describe("where the live match should be", () => {
  it("skips a match that is over, plays fast while behind and normally when level", () => {
    expect(catchUpPace(at, at + minutes(20), 0)).toBe("skip");
    expect(catchUpPace(at, at + minutes(10), 0)).toBe(8);
    expect(catchUpPace(at, at + minutes(10), 60 * 60)).toBe(1);
    // Half-time stops the clock for a few seconds: that is not being behind.
    expect(catchUpPace(at, at + minutes(10), 60 * 60 - 36)).toBe(1);
    expect(catchUpPace(at + minutes(60), at, 0)).toBe(1);
  });
});

describe("when the match began", () => {
  beforeEach(() => {
    const kept = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("reads the server's time in a page opened after the kick-off", () => {
    expect(kickoffTime(room, 0, at + minutes(9))).toBe(at);
  });

  it("does not trust a clock an hour fast in the page that saw the room before", () => {
    const now = at + minutes(60);
    expect(kickoffTime(room, now - 4000, now)).toBe(now - 4000);
  });

  it("uses the server's time when that page slept through the kick-off", () => {
    expect(kickoffTime(room, at - minutes(3), at + minutes(8))).toBe(at);
  });

  it("never begins in the future, and keeps its answer after a reload", () => {
    expect(kickoffTime(room, 0, at - minutes(60))).toBe(at - minutes(60));
    const released = { ...room, updated_at: new Date(at + minutes(16)).toISOString() };
    expect(kickoffTime(released, 0, at + minutes(17))).toBe(at - minutes(60));
    expect(kickoffTime({ ...released, id: "other" }, 0, at + minutes(17))).toBe(at + minutes(16));
  });

  it("works without storage", () => {
    vi.stubGlobal("sessionStorage", undefined);
    expect(kickoffTime(room, 0, at + minutes(1))).toBe(at);
  });
});
