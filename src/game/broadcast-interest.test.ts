import { describe, expect, it } from "vitest";
import type { SimView } from "./sim-contracts";
import { broadcastInterest } from "./broadcast-interest";

function makeSim(overrides: Partial<SimView> = {}): SimView {
  return {
    time: 120,
    possession: "home",
    ball: { x: 0, z: 0, vx: 0, vz: 0, height: 0.12, holder: null },
    players: [],
    stats: {
      home: { goals: 0 },
      away: { goals: 0 },
    } as SimView["stats"],
    home: { clubId: "h" } as SimView["home"],
    away: { clubId: "a" } as SimView["away"],
    minute: () => 2,
    ...overrides,
  };
}

describe("broadcastInterest", () => {
  it("detects high danger, shotPower, and attack zone near goal", () => {
    const sim = makeSim({
      possession: "home",
      ball: { x: 44, z: 2, vx: 22, vz: 1, height: 1.4, holder: null },
      players: [
        { id: "h1", x: 42, z: 3 } as SimView["players"][number],
        { id: "a1", x: 45, z: 0 } as SimView["players"][number],
        { id: "a2", x: 43, z: -2 } as SimView["players"][number],
      ],
    });
    const out = broadcastInterest(sim);
    expect(out.danger).toBeGreaterThan(0.75);
    expect(out.shotPower).toBeGreaterThan(0.5);
    expect(out.excitement).toBeGreaterThan(0.6);
    expect(out.zone).toBe("ataque");
    expect(out.attackSide).toBe("home");
    expect(out.nearby).toBe(3);
  });

  it("flags fast transitions in midfield as counter attacks", () => {
    const sim = makeSim({
      possession: "away",
      ball: { x: -5, z: 4, vx: -18, vz: 2, height: 0.2, holder: null },
    });
    const out = broadcastInterest(sim);
    expect(out.counter).toBe(true);
    expect(out.zone).toBe("meio");
  });
});
