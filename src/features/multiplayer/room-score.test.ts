import { describe, expect, it } from "vitest";

import { officialScore } from "./room-score";

const done = { server_seeded: true, status: "done", state: { hg: 2, ag: 0 } };

describe("official room score", () => {
  it("reads the score of a finished room, zero included", () => {
    expect(officialScore(done)).toEqual({ home: 2, away: 0 });
  });

  it("shows no score until the server finishes a room it seeded", () => {
    expect(officialScore({ ...done, status: "settling" })).toBeNull();
    expect(officialScore({ ...done, server_seeded: false })).toBeNull();
  });

  it("shows no score for a room that closed before the end", () => {
    for (const state of [null, {}, { hg: 1 }, { hg: "2", ag: "0" }, { hg: 1.5, ag: 0 }])
      expect(officialScore({ ...done, state })).toBeNull();
  });
});
