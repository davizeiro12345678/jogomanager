import { expect, it } from "vitest";

import { buildTeamSetup } from "./quickMatch";
import { MatchSim } from "./sim";

const create = () =>
  new MatchSim(buildTeamSetup("fla"), buildTeamSetup("pal"), "sent-off-minutes", {
    rulesRevision: 2,
  });
const playTo = (sim: MatchSim, minute: number) => {
  while (!sim.finished && sim.minute() < minute) sim.step(1 / 30, 6);
};
const minutesOf = (sim: MatchSim, pid: string) =>
  sim.playerRatings().find((rating) => rating.pid === pid)!.minutes;

it("stops counting the minutes of a player who was sent off", () => {
  const sim = create();
  playTo(sim, 11);
  const player = sim.players.find((p) => p.side === "home" && p.pos === "DF" && !p.sentOff)!;
  sim.sendOff(player, "entrada violenta");
  expect(minutesOf(sim, player.pid)).toBe(11);
  playTo(sim, 40);
  expect(minutesOf(sim, player.pid)).toBe(11);
  const starter = sim.players.find((p) => p.onSince === 0 && !p.sentOff)!;
  expect(minutesOf(sim, starter.pid)).toBe(40);
});

it("counts one minute for a red card in the first one", () => {
  const sim = create();
  const player = sim.players.find((p) => p.side === "home" && p.pos === "DF")!;
  sim.sendOff(player, "entrada violenta");
  playTo(sim, 5);
  expect(minutesOf(sim, player.pid)).toBe(1);
});

it("still opens a match saved before the count was closed", () => {
  const sim = create();
  playTo(sim, 11);
  const player = sim.players.find((p) => p.side === "home" && p.pos === "DF" && !p.sentOff)!;
  sim.sendOff(player, "entrada violenta");
  const saved = structuredClone(sim.checkpoint());
  const before = (
    saved.state["players"] as { id: string; minutes: number; onSince: number }[]
  ).find(({ id }) => id === player.id)!;
  Object.assign(before, { minutes: 0, onSince: 0 });

  const reopened = create();
  reopened.restoreCheckpoint(saved);
  playTo(reopened, 20);
  expect(minutesOf(reopened, player.pid)).toBe(20);
});
