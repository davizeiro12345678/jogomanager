import { describe, expect, it } from "vitest";
import type { MatchStats, SimView } from "@/game/sim-contracts";
import { FIELD_X } from "@/game/sim-rules";
import { createPitchContactSampler } from "./pitch-contact";

function frame(time: number, shots = 0, fouls = 0): Pick<SimView, "time" | "ball" | "stats"> {
  return {
    time,
    ball: { x: 0, z: 0, vx: 8, vz: 0, height: 0.12, holder: null },
    stats: { home: { shots, fouls } as MatchStats, away: { shots: 0, fouls: 0 } as MatchStats },
  };
}

describe("permanent pitch marks", () => {
  it("leaves an uninterrupted rolling ball without a visible trail", () => {
    const sample = createPitchContactSampler();
    for (let i = 0; i < 20; i++) {
      const current = frame(i / 4);
      current.ball.x = i * 2;
      expect(sample(current)).toBeNull();
    }
  });

  it("records a nearby shot or foul once, without painting existing stats on mount", () => {
    const sample = createPitchContactSampler();
    expect(sample(frame(50, 5))).toBeNull();
    expect(sample(frame(51, 6))).toEqual({ kind: "shot", sequence: 6 });
    expect(sample(frame(51, 6))).toBeNull();
    expect(sample(frame(52, 6, 1))).toEqual({ kind: "foul", sequence: 1 });
  });

  it("ignores skipped, rewound, out-of-bounds and airborne samples", () => {
    const sample = createPitchContactSampler();
    sample(frame(12));
    expect(sample(frame(30, 1))).toBeNull();
    expect(sample(frame(10, 0))).toBeNull();
    const outside = frame(11, 1);
    outside.ball.x = FIELD_X;
    expect(sample(outside)).toBeNull();
    const airborne = frame(12, 2);
    airborne.ball.height = 1.2;
    expect(sample(airborne)).toBeNull();
    expect(sample(frame(13, 2, 1))).toEqual({ kind: "foul", sequence: 1 });
  });
});
