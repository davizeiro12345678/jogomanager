import { describe, expect, it } from "vitest";
import { MatchSim } from "./sim";
import { buildTeamSetup } from "./quickMatch";
import { snapshotMatch } from "./live-match";
import { unreadMatchEvents } from "./match-event-cursor";
import { refereeWhistlePattern } from "./referee-whistle";
import type { MatchEventLog } from "./types";

describe("referee signal", () => {
  it("publishes the v3 kickoff as the first sequenced event without altering legacy revision", () => {
    for (const revision of [undefined, 3] as const) {
      const sim = new MatchSim(
        buildTeamSetup("fla"),
        buildTeamSetup("pal"),
        "whistle-qa",
        revision === 3 ? { rulesRevision: 2, contactPhysicsRevision: 3 } : undefined,
      );
      try {
        const packet = snapshotMatch(sim, 1);
        expect(packet.eventSeq).toBe(revision === 3 ? 1 : 0);
        if (revision === 3)
          expect(unreadMatchEvents(packet.events!, packet.eventSeq!, 0).map((e) => e.type)).toEqual(
            ["kickoff"],
          );
      } finally {
        sim.dispose();
      }
    }
  });
  it("distinguishes starts, fouls and full-time from non-referee events", () => {
    expect(refereeWhistlePattern("kickoff")).toHaveLength(1);
    expect(refereeWhistlePattern("foul")).toHaveLength(1);
    expect(refereeWhistlePattern("offside")).toHaveLength(1);
    expect(refereeWhistlePattern("halftime")).toHaveLength(2);
    expect(refereeWhistlePattern("fulltime")).toHaveLength(3);
    for (const type of [
      "goal",
      "shot",
      "save",
      "yellow",
      "red",
      "crowd",
    ] as MatchEventLog["type"][])
      expect(refereeWhistlePattern(type)).toEqual([]);
  });
});
