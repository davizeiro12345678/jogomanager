import type { MowPattern } from "@/components/game/stadium/textures/grass";
import type { PitchTextureName, TextureName } from "./ktx2";

type PitchMaps = { albedo: PitchTextureName | null; roughness: TextureName | null };

/** Only stream the authored map for the club's selected mowing pattern. */
export function pitchTextureSelection(pattern: MowPattern, high: boolean): PitchMaps {
  if (!high) return { albedo: null, roughness: null };
  return { albedo: `pitch-${pattern}`, roughness: pattern === "checker" ? "grassRough" : null };
}
