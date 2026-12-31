import { expect, it } from "vitest";

import { initCareer } from "@/game/career";
import type { CareerState, Player } from "@/game/types";
import { benchView } from "./bench-view";

const base = initCareer("bra", "fla", "Ana");
const withPlayers = (changes: Record<string, Partial<Player>>): CareerState => ({
  ...base,
  players: Object.fromEntries(
    Object.entries(base.players).map(([id, p]) => [
      id,
      { ...p, condition: 95, injuryWeeks: 0, suspended: false, ...changes[id] },
    ]),
  ),
});
const reserves = Object.values(base.players).filter((p) => !base.lineup.includes(p.id));
const reserve = reserves.find((p) => p.pos === "MF")!;
const midfield = base.lineup.map((id) => base.players[id]!).filter((p) => p.pos === "MF");

it("puts first the reserve who would improve the team, against the weakest of his position", () => {
  const [first] = benchView(withPlayers({ [reserve.id]: { ovr: 97 } }));
  const weakest = Math.min(...midfield.map((p) => p.ovr));
  expect(first!.player.id).toBe(reserve.id);
  expect(first!.starter.pos).toBe("MF");
  expect(first!.gain).toBe(97 - Math.round(weakest));
});

it("offers fresh legs for a tired starter before a small gain", () => {
  const [weakest] = [...midfield].sort((a, b) => a.ovr - b.ovr);
  const [first] = benchView(withPlayers({ [weakest!.id]: { condition: 40 } }));
  expect(first).toMatchObject({ fresher: true, starter: { id: weakest!.id } });
});

it("offers a goalkeeper first when an outfield player stands in the goal", () => {
  const keeper = base.lineup.find((id) => base.players[id]!.pos === "GK")!;
  const state = withPlayers({});
  const lineup = state.lineup.map((id) => (id === keeper ? reserve.id : id));
  const [first] = benchView({ ...state, lineup });
  expect(first).toMatchObject({ keeper: true, player: { pos: "GK" }, starter: { id: reserve.id } });
});

it("lists nobody who cannot play, and never more than five", () => {
  const rows = benchView(withPlayers({ [reserve.id]: { ovr: 97, injuryWeeks: 2 } }));
  expect(rows.map((row) => row.player.id)).not.toContain(reserve.id);
  expect(rows.length).toBeLessThanOrEqual(5);
  expect(benchView({ ...base, players: {}, lineup: [] })).toEqual([]);
});
