import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { PLAIT_U, strandAlpha, TUFT_U } from "./hair-strands";
import { lookFor, proportionsFor, type BeardStyle, type HairStyle } from "./player-model";
import { playerMaterials } from "./player-materials";
import { buildSculptedFace, sculptedHair } from "./player-sculpt";

const kit = {
  base: "#af1830",
  detail: "#fff",
  pattern: "solid",
  shorts: "#eee",
  socks: "#eee",
} as const;
const STYLES: HairStyle[] = [
  "short",
  "medium",
  "curly",
  "afro",
  "mohawk",
  "bun",
  "ponytail",
  "braids",
  "dreads",
  "headband",
];

function faceOf(look: ReturnType<typeof lookFor>, portrait: boolean) {
  const mats = playerMaterials(look, kit, null, "alta");
  return { mats, face: buildSculptedFace(proportionsFor(look), look, mats, true, portrait) };
}
const release = (face: ReturnType<typeof faceOf>["face"]) =>
  Object.values(face).forEach((parts) => parts.forEach((part) => part.geometry.dispose()));

describe("hair strands", () => {
  it("lies solid at the root of a lock and parts into strands towards the tip", () => {
    const cover = (v: number) => {
      let sum = 0;
      for (let i = 0; i < 400; i++) sum += strandAlpha(2 + (i % 40) + (i + 0.5) / 400, v);
      return sum / 400;
    };
    expect(cover(0)).toBeLessThan(0.4);
    expect(cover(0.25)).toBeGreaterThan(0.95);
    expect(cover(0.6)).toBeLessThan(cover(0.35));
    expect(cover(0.8)).toBeLessThan(0.45);
    expect(cover(1)).toBeLessThan(0.02);
    // Whiskers show skin between them from the start, a plait never does.
    expect(strandAlpha(PLAIT_U + 0.01, 0.99)).toBe(1);
    let tuft = 0;
    for (let i = 0; i < 400; i++) tuft += strandAlpha(TUFT_U + (i % 38) + (i + 0.5) / 400, 0.4);
    expect(tuft / 400).toBeLessThan(0.75);
  });

  it("grows every haircut and beard within the triangles of the old shell, the same each time", () => {
    for (const [portrait, scalp, beard] of [
      [true, 13_824, 1_568],
      [false, 4_608, 1_568],
    ] as const)
      for (const hairStyle of STYLES) {
        const count = (style: BeardStyle) => {
          const look = { ...lookFor("strand-budget", "MF"), hairStyle, beard: style };
          const { mats, face } = faceOf(look, portrait);
          const parts = [...face.hair, ...face.hairSecondary];
          // One material and nothing transparent: no sheet to sort over the jaw.
          for (const part of parts) {
            if (part.material !== mats.hair) expect(look.headband).toBe(true);
            expect(part.material.transparent).toBe(false);
            for (const name of ["position", "normal", "uv", "color"])
              expect(
                Array.from(part.geometry.getAttribute(name).array).every(Number.isFinite),
              ).toBe(true);
          }
          const triangles = parts
            .filter((part) => part.material === mats.hair)
            .reduce((sum, part) => sum + part.geometry.index!.count / 3, 0);
          release(face);
          return triangles;
        };
        const plain = count("none");
        // The knot is a ball of its own, as it was before.
        expect(plain).toBeLessThanOrEqual(scalp + (hairStyle === "bun" ? 216 : 0));
        expect(count("full")).toBeLessThanOrEqual(plain + beard);
      }
    const look = { ...lookFor("strand-budget", "MF"), hairStyle: "curly" as const };
    const [a, b] = [0, 1].map(() => sculptedHair(proportionsFor(look), look));
    expect(Array.from(a!.getAttribute("position").array)).toEqual(
      Array.from(b!.getAttribute("position").array),
    );
    a!.dispose();
    b!.dispose();
  });

  it("tells the haircuts apart from the front by their outline alone", () => {
    // Which of 24 x 32 cells beside and above the face are covered by hair.
    const outline = (hairStyle: HairStyle) => {
      const look = { ...lookFor("strand-outline", "MF"), hairStyle, beard: "none" as const };
      const P = proportionsFor(look);
      const { face } = faceOf(look, false);
      const cells = new Set<number>();
      for (const { geometry, matrix } of [...face.hair, ...face.hairSecondary]) {
        const point = new THREE.Vector3(),
          position = geometry.getAttribute("position");
        for (let i = 0; i < position.count; i++) {
          point.fromBufferAttribute(position, i).applyMatrix4(matrix).divideScalar(P.headR);
          cells.add(Math.floor((point.x + 1.8) * 6.6) * 64 + Math.floor((point.y + 2.2) * 6.6));
        }
      }
      release(face);
      return cells;
    };
    const shapes = STYLES.filter((style) => style !== "headband").map(outline);
    for (let i = 0; i < shapes.length; i++)
      for (let j = i + 1; j < shapes.length; j++) {
        const [a, b] = [shapes[i]!, shapes[j]!];
        const shared = [...a].filter((cell) => b.has(cell)).length;
        expect(shared / (a.size + b.size - shared), `${STYLES[i]} ${STYLES[j]}`).toBeLessThan(0.9);
      }
  });

  it("draws no rays round the pole of the crown", () => {
    const look = { ...lookFor("strand-crown", "MF"), hairStyle: "short" as const };
    const P = proportionsFor(look);
    const hair = sculptedHair(P, look);
    const uv = hair.getAttribute("uv"),
      color = hair.getAttribute("color");
    let low = Infinity,
      high = 0;
    for (let i = 0; i < uv.count; i++)
      if (uv.getX(i) <= 1 && uv.getY(i) > 0.9) {
        low = Math.min(low, color.getX(i));
        high = Math.max(high, color.getX(i));
      }
    expect(high - low).toBeLessThan(0.02);
    hair.dispose();
  });
});
