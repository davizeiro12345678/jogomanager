import { describe, expect, it } from "vitest";
import { unreadMatchEvents } from "./match-event-cursor";
import type { MatchEventLog } from "./types";

function event(n: number): MatchEventLog {
  return { minute: n, type: n === 100 ? "fulltime" : "foul", side: "neutral", text: String(n) };
}
describe("bounded live match event history", () => {
  it("consumes the newest events after the 80-event history wraps, including full time", () => {
    const history = Array.from({ length: 80 }, (_, i) => event(i + 21));
    expect(unreadMatchEvents(history, 100, 98)).toEqual([event(99), event(100)]);
    expect(unreadMatchEvents(history, 100, 100)).toEqual([]);
  });
  it("consumes only retained events when the client was disconnected for longer than the history", () => {
    const history = Array.from({ length: 80 }, (_, i) => event(i + 21));
    expect(unreadMatchEvents(history, 100, 4)).toEqual(history);
  });
  it("does not replay stale history when the sequence goes backwards", () => {
    expect(unreadMatchEvents([event(1)], 1, 100)).toEqual([]);
  });
  it("handles initial and empty histories", () => {
    expect(unreadMatchEvents([event(1)], 1, 0)).toEqual([event(1)]);
    expect(unreadMatchEvents([], 5, 0)).toEqual([]);
  });
});
