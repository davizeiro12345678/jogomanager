import { expect, it, vi } from "vitest";
import { buildTeamSetup } from "./quickMatch";
import { FIELD_Z, MATCH_SIMULATION_STEP, MatchSim } from "./sim";
import { THROW_IN_BOUNDARY_Z } from "./sim-rules";

function flight(revision: 5 | 6 | 7, direction: -1 | 1, startHeight: number) {
  const sim = new MatchSim(
    buildTeamSetup("fla"),
    buildTeamSetup("pal"),
    "touchline-contact-order",
    {
      rulesRevision: 2,
      contactPhysicsRevision: revision,
      weather: "clear",
    },
  );
  for (const [index, player] of sim.players.entries()) {
    player.x = -24 + index * 2;
    player.z = player.side === "home" ? -15 : 15;
    player.vx = player.vz = 0;
  }
  const passer = sim.players.find((p) => p.side === "home" && p.pos !== "GK")!;
  const receiver = sim.players.find((p) => p.side === "home" && p !== passer)!;
  const defender = sim.players.find((p) => p.side === "away" && p.pos !== "GK")!;
  defender.x = 0;
  defender.z = direction * 33.4;
  sim.ball = {
    x: 0,
    z: direction * 33.2,
    vx: 0,
    vz: direction * 42,
    height: startHeight,
    holder: null,
  };
  sim.ballVy = -4;
  sim.lastTouch = "home";
  sim.pass = { from: passer.id, to: receiver.id, fromX: 0, dir: 1, until: 2, side: "home" };
  return { sim, defender };
}

it.each([-1, 1] as const)("preserves a v5 block after exit on side %s", (direction) => {
  const { sim, defender } = flight(5, direction, 2.02);
  const random = vi.spyOn(sim, "rnd").mockReturnValue(0);
  try {
    sim.step(MATCH_SIMULATION_STEP);
    expect(defender.tackles).toBe(1);
    expect(Math.abs(sim.ball.z)).toBeGreaterThan(FIELD_Z);
    expect(sim.ball.holder).toBeNull();
  } finally {
    random.mockRestore();
    sim.dispose();
  }
});

it.each(
  ([6, 7] as const).flatMap((revision) =>
    ([-1, 1] as const).map((direction) => ({ revision, direction })),
  ),
)(
  "awards the v$revision throw-in on side $direction before a late block",
  ({ revision, direction }) => {
    const { sim, defender } = flight(revision, direction, 2.02);
    const random = vi.spyOn(sim, "rnd").mockReturnValue(0);
    try {
      sim.step(MATCH_SIMULATION_STEP);
      expect(defender.tackles).toBe(0);
      expect(sim.ball.z).toBe(direction * (FIELD_Z - 1));
      expect(sim.players.find((player) => player.id === sim.ball.holder)?.side).toBe("away");
    } finally {
      random.mockRestore();
      sim.dispose();
    }
  },
);

it.each([-1, 1] as const)("allows a v6 block before exit on side %s", (direction) => {
  const { sim, defender } = flight(6, direction, 1.7);
  const random = vi.spyOn(sim, "rnd").mockReturnValue(0);
  try {
    sim.step(MATCH_SIMULATION_STEP);
    expect(defender.tackles).toBe(1);
    expect(Math.abs(sim.ball.z)).toBeLessThan(THROW_IN_BOUNDARY_Z);
    expect(sim.ball.holder).toBeNull();
  } finally {
    random.mockRestore();
    sim.dispose();
  }
});
