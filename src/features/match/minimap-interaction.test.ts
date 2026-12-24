import { describe, expect, it } from "vitest";
import type { SimPlayer } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import {
  MINIMAP_H,
  MINIMAP_W,
  minimapToPitch,
  pickMinimapTarget,
  pitchToMinimapX,
  pitchToMinimapZ,
} from "./minimap-interaction";

describe("minimap-interaction coordinate mapping and picking", () => {
  it("round-trips pitch coordinates accurately", () => {
    const cx = pitchToMinimapX(21.5);
    const cz = pitchToMinimapZ(-13.2);
    const out = minimapToPitch(cx, cz);
    expect(out.x).toBeCloseTo(21.5, 4);
    expect(out.z).toBeCloseTo(-13.2, 4);
  });

  it("clamps clicks outside the pitch border to field limits", () => {
    const out = minimapToPitch(-50, MINIMAP_H + 50);
    expect(out.x).toBe(-FIELD_X);
    expect(out.z).toBe(FIELD_Z);
  });

  it("selects the nearest active player within hit radius or falls back to pitch peek", () => {
    const striker = {
      id: "home-9",
      side: "home",
      name: "Camisa 9",
      number: 9,
      pos: "ST",
      x: 15,
      z: 6,
      sentOff: false,
    } as SimPlayer;
    const sentOff = {
      id: "away-4",
      side: "away",
      name: "Expulso",
      number: 4,
      pos: "CB",
      x: -10,
      z: -5,
      sentOff: true,
    } as SimPlayer;

    const px = pitchToMinimapX(striker.x) + 3;
    const pz = pitchToMinimapZ(striker.z) - 2;
    const pickedPlayer = pickMinimapTarget([striker, sentOff], px, pz);
    expect(pickedPlayer.kind).toBe("player");
    if (pickedPlayer.kind === "player") {
      expect(pickedPlayer.player.id).toBe("home-9");
    }

    const pickedSentOffArea = pickMinimapTarget(
      [striker, sentOff],
      pitchToMinimapX(sentOff.x),
      pitchToMinimapZ(sentOff.z),
    );
    expect(pickedSentOffArea.kind).toBe("pitch");

    const pickedEmpty = pickMinimapTarget([striker], MINIMAP_W * 0.15, MINIMAP_H * 0.2);
    expect(pickedEmpty.kind).toBe("pitch");
  });
});
