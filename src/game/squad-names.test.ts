import { describe, expect, it } from "vitest";

import { CLUBS } from "./data/leagues";
import { buildSquad } from "./squad";

describe("generated squads", () => {
  it("give every player a name of his own, without a number", () => {
    // These clubs drew the same name twice and had a "Felipe Freitas 2" in the squad.
    for (const id of ["gre", "vas", "san", "rbb", "mir", "juv", "ath", "ame"]) {
      expect(CLUBS[id], id).toBeDefined();
      const names = buildSquad(id).map((player) => player.name);
      expect(names.filter((name) => /\d/.test(name))).toEqual([]);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});
