import { describe, expect, it } from "vitest";
import { unreadMatchEvents } from "./match-event-cursor";
import type { MatchEventLog } from "./types";
import { snapshotMatch, snapshotMatchPacket, WorkerMatchView } from "./live-match";
import { buildTeamSetup } from "./quickMatch";
import { MatchSim } from "./sim";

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

describe("narration and worker event snapshots", () => {
  it("delivers the unsequenced kickoff exactly once before later events", () => {
    const home = buildTeamSetup("fla");
    const away = buildTeamSetup("pal");
    const sim = new MatchSim(home, away, "cursor-kickoff");
    const view = new WorkerMatchView(home, away);
    try {
      view.apply(snapshotMatch(sim, 1));
      expect(view.eventSeq).toBe(0);
      const first = unreadMatchEvents(view.events, view.eventSeq, null);
      expect(first.map((item) => item.type)).toEqual(["kickoff"]);
      expect(unreadMatchEvents(view.events, view.eventHistorySeq!, 0)).toEqual([]);
    } finally {
      sim.dispose();
    }
  });

  it("waits for the event payload when a sparse snapshot announces a new event", () => {
    const home = buildTeamSetup("fla");
    const away = buildTeamSetup("pal");
    const sim = new MatchSim(home, away, "cursor-sparse");
    const view = new WorkerMatchView(home, away);
    try {
      view.apply(snapshotMatch(sim, 1));
      const added: MatchEventLog = { minute: 1, type: "goal", side: "home", text: "Gol!" };
      sim.pushEvent(added);
      view.apply(snapshotMatch(sim, 2, undefined, false));
      expect(view.eventSeq).toBe(1);
      expect(view.eventHistorySeq).toBe(0);
      expect(unreadMatchEvents(view.events, view.eventHistorySeq!, 0)).toEqual([]);
      view.apply(snapshotMatch(sim, 3));
      expect(view.events.at(-1)).toEqual(added);
      expect(view.eventHistorySeq).toBe(1);
      expect(unreadMatchEvents(view.events, view.eventHistorySeq!, 0)).toEqual([added]);
    } finally {
      sim.dispose();
    }
  });

  it("does not mark a missing legacy packet's events as delivered", () => {
    const home = buildTeamSetup("fla");
    const away = buildTeamSetup("pal");
    const sim = new MatchSim(home, away, "cursor-packet-gap");
    const view = new WorkerMatchView(home, away);
    try {
      view.apply(snapshotMatchPacket(sim, 1, { includeMetadata: true }));
      expect(view.eventHistorySeq).toBe(0);
      const first = event(1);
      const second = event(2);
      sim.pushEvent(first);
      snapshotMatchPacket(sim, 2);
      sim.pushEvent(second);
      view.apply(snapshotMatchPacket(sim, 3));
      expect(view.eventSeq).toBe(2);
      expect(view.eventHistorySeq).toBe(0);
      view.apply(snapshotMatch(sim, 4));
      expect(unreadMatchEvents(view.events, view.eventHistorySeq!, 0)).toEqual([first, second]);
    } finally {
      sim.dispose();
    }
  });

  it("reads a real MatchSim bounded feed after it wraps", () => {
    const home = buildTeamSetup("fla");
    const away = buildTeamSetup("pal");
    const sim = new MatchSim(home, away, "cursor-wrap");
    const view = new WorkerMatchView(home, away);
    try {
      for (let i = 1; i <= 100; i++) sim.pushEvent(event(i));
      view.apply(snapshotMatch(sim, 1));
      expect(view.events).toHaveLength(80);
      expect(unreadMatchEvents(view.events, view.eventHistorySeq!, 98)).toEqual([
        event(99),
        event(100),
      ]);
    } finally {
      sim.dispose();
    }
  });
});
