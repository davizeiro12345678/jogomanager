import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { buildReadySquad, withCustomPlayers } from "./career-squad";
import type { Position } from "./types";

const base = { clubId: "fla", age: 24, contractYears: 3, wage: 0.2, value: 5 };
const custom = (id: string, ovr: number, pos: Position = "FW") => ({
  ...base,
  id,
  name: id,
  pos,
  ovr,
});
let players: unknown[];

beforeEach(() => {
  players = [];
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) =>
        key === "manager3d.custom.v1" ? JSON.stringify({ clubs: {}, players }) : null,
      setItem: () => undefined,
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

it("keeps every registered player, whatever their level and position", () => {
  const generated = buildReadySquad("fla");
  // Weaker than anyone at the club: the second used to take the first one's place.
  players = [custom("eu", 40), custom("amigo", 41), custom("primo", 42)];
  const squad = withCustomPlayers("fla", generated);
  expect(squad.map((p) => p.id)).toEqual(expect.arrayContaining(["eu", "amigo", "primo"]));
  expect(squad).toHaveLength(generated.length);
});

it("never leaves the club without a goalkeeper to fit one more outfield player", () => {
  const generated = buildReadySquad("fla");
  const forwards = generated.filter((p) => p.pos === "FW").length;
  players = Array.from({ length: forwards + 3 }, (_, i) => custom(`fw-${i}`, 45));
  const squad = withCustomPlayers("fla", generated);
  expect(squad.filter((p) => p.id.startsWith("fw-"))).toHaveLength(forwards + 3);
  expect(squad.filter((p) => p.pos === "GK")).toHaveLength(
    generated.filter((p) => p.pos === "GK").length,
  );
});

it("leaves out a stored player without a level instead of putting NaN in the squad", () => {
  const generated = buildReadySquad("fla");
  players = [{ id: "half", clubId: "fla", name: "Half", pos: "FW" }];
  expect(withCustomPlayers("fla", generated)).toEqual(generated);
});
