import { expect, it } from "vitest";
import { MOW_PATTERNS } from "@/components/game/stadium/textures/grass";
import { pitchTextureSelection } from "./pitch-texture-selection";

it("streams the authored map of every mowing pattern and preserves medium and low fallback", () => {
  for (const pattern of MOW_PATTERNS) {
    expect(pitchTextureSelection(pattern, true)).toEqual({
      albedo: `pitch-${pattern}`,
      roughness: pattern === "checker" ? "grassRough" : null,
    });
    expect(pitchTextureSelection(pattern, false)).toEqual({ albedo: null, roughness: null });
  }
});
