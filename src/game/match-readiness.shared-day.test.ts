import { describe, expect, it } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import { matchAttributes } from "./match-readiness";
import { teamDay } from "./match-probability";
import { MatchSim } from "./sim";

describe("shared deterministic team-day context", () => {
  it("preserves every starting player attribute for both teams", () => {
    const seed = "shared-team-day-parity-2026";
    for (const [teamId, side] of [
      ["fla", "home"],
      ["pal", "away"],
    ] as const) {
      const day = teamDay(seed, side);
      for (const player of buildTeamSetup(teamId).players) {
        expect(matchAttributes(player, seed, side, undefined, day)).toStrictEqual(
          matchAttributes(player, seed, side),
        );
      }
    }
  });

  it("uses the supplied deterministic day rather than recalculating it", () => {
    const player = buildTeamSetup("fla").players[0]!;
    const seed = "shared-day-explicit-override";
    const normal = matchAttributes(player, seed, "home");
    const oppositeDay = teamDay(seed, "away");
    expect(oppositeDay).not.toBe(teamDay(seed, "home"));
    expect(matchAttributes(player, seed, "home", undefined, oppositeDay)).not.toStrictEqual(normal);
  });

  it("keeps both starting XIs bitwise-identical to independently computed readiness", () => {
    for (const seed of ["bench-setup", "seed-with-unicode-ação", "playoffs-2026"]) {
      const home = buildTeamSetup("fla");
      const away = buildTeamSetup("pal");
      const sim = new MatchSim(home, away, seed);
      for (const athlete of sim.players) {
        const setup = athlete.side === "home" ? home : away;
        const source = setup.players.find((player) => player.id === athlete.pid)!;
        const expected = matchAttributes(source, seed, athlete.side);
        expect({
          pace: athlete.pace,
          shooting: athlete.shooting,
          passing: athlete.passing,
          defending: athlete.defending,
          physical: athlete.physical,
          stamina: athlete.stamina,
        }).toStrictEqual(expected);
      }
    }
  });
});
