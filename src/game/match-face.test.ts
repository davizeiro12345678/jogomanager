import { describe, expect, it } from "vitest";
import * as THREE from "three";

import { deepenMatchHead, matchFaceParts } from "./match-face";
import { HAIR_COLORS, SKIN_TONES } from "./kits";
import { lookFor, proportionsFor } from "./player-model";
import { skinAlbedo } from "./player-morphology";
import { bodyHairTone } from "./rig-materials";

// The match skin reads authored pigment; without this flag parts drop it.
const skinMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true });
const looks = Array.from({ length: 24 }, (_, i) => lookFor(`face-${i}`, "MF", false));

describe("match face", () => {
  it("adds eyes, brows and mouth without adding a material", () => {
    const skin = skinMaterial();
    for (const look of looks) {
      const parts = matchFaceParts(proportionsFor(look), look, skin);
      // Eyeball, iris, two lids and a brow per side, then two lips.
      expect(parts).toHaveLength(12);
      expect(new Set(parts.map((part) => part.material))).toEqual(new Set([skin]));
    }
  });

  it("gives every vertex a finite pigment on every skin tone", () => {
    const skin = skinMaterial();
    for (const look of looks) {
      for (const { geometry } of matchFaceParts(proportionsFor(look), look, skin)) {
        const color = geometry.getAttribute("color");
        expect(color.count).toBe(geometry.getAttribute("position").count);
        for (const value of color.array) {
          expect(Number.isFinite(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("keeps the pupil darker than the white of the eye once the skin tints it", () => {
    for (const look of looks) {
      const skin = new THREE.Color(skinAlbedo(look.skin));
      const parts = matchFaceParts(proportionsFor(look), look, skinMaterial());
      const shown = (part: number, pick: (...values: number[]) => number) => {
        const color = parts[part]!.geometry.getAttribute("color");
        return pick(...Array.from({ length: color.count }, (_, i) => color.getX(i) * skin.r));
      };
      expect(shown(1, Math.min)).toBeLessThan(shown(0, Math.max) * 0.2);
    }
  });

  it("only darkens the head, and the same athlete always gets the same face", () => {
    const look = looks[0]!;
    const P = proportionsFor(look);
    const shaded = () => {
      const head = new THREE.SphereGeometry(P.headR, 24, 16);
      const count = head.getAttribute("position").count;
      head.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
      return deepenMatchHead(head, P, look.seed).getAttribute("color").array;
    };
    const first = shaded();
    expect(Math.max(...first)).toBeLessThanOrEqual(1.000001);
    expect(Math.min(...first)).toBeGreaterThan(0.2);
    expect(shaded()).toEqual(first);
  });

  it("keeps brows and beard darker than the complexion under bleached hair", () => {
    const light = ({ r, g, b }: THREE.Color) => r * 0.3 + g * 0.6 + b * 0.1;
    for (const skin of SKIN_TONES)
      for (const hair of [...HAIR_COLORS, "#f0d77a", "#ffffff"])
        expect(light(bodyHairTone(skin, hair))).toBeLessThan(
          light(new THREE.Color(skinAlbedo(skin))) * 0.45,
        );
    // Hair that is already dark enough stays as it is.
    expect(bodyHairTone("#f0c9a4", "#1a120d").getHexString()).toBe("1a120d");
  });
});
