import * as THREE from "three";
import type { HairStyle } from "./player-model";
import { lookFor } from "./player-model";
import { mergeRigParts, rigPart } from "./rig-geometry";
import { sculptedHair } from "./player-sculpt";

export const LOW_HAIR_FAMILIES = ["cropped", "textured", "tied", "crest"] as const;
export type LowHairFamily = (typeof LOW_HAIR_FAMILIES)[number];

export function lowHairFamily(style: HairStyle): LowHairFamily {
  if (style === "afro" || style === "curly" || style === "dreads") return "textured";
  if (style === "bun" || style === "ponytail" || style === "braids") return "tied";
  return style === "mohawk" ? "crest" : "cropped";
}

/** Four immutable meshes cover the haircut silhouettes of the whole team.
 * Material batching stays independent of the number of players. */
export function lowHairGeometry(family: LowHairFamily, ultra = false) {
  const P = { headR: 0.5, headW: 0.5, headD: 0.5 };
  const style = family === "textured" ? "curly" : family === "tied" ? "bun" : "short";
  const look = { ...lookFor("lod-hair", "MF"), hairStyle: style as HairStyle, hairVolume: 1 };
  const material = new THREE.MeshBasicMaterial();
  // The crest stands on a shaved scalp, drawn by the cropped family.
  const parts =
    family === "crest"
      ? []
      : [
          rigPart(
            sculptedHair(
              P,
              look,
              false,
              ultra ? { columns: 22, rows: 10 } : { columns: 12, rows: 6 },
            ),
            material,
          ),
        ];
  if (family === "tied")
    parts.push(
      rigPart(new THREE.SphereGeometry(0.15, 8, 6), material, {
        // A knot on the crown, a tail and plaits share it: tall, and behind.
        position: [0, 0.44, -0.4],
        scale: [0.95, 2, 0.75],
      }),
    );
  if (family === "crest")
    parts.push(
      rigPart(new THREE.SphereGeometry(0.375, 10, 8), material, {
        position: [0, 0.5, -0.05],
        scale: [0.24, 0.74, 1.14],
      }),
    );
  const geometry = mergeRigParts(parts)[0]!.geometry;
  material.dispose();
  return geometry;
}
