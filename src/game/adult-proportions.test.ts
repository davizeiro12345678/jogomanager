import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { SKIN_TONES } from "./kits";
import { lookFor, proportionsFor } from "./player-model";
import { FACE, faceMorphology, irisTone } from "./player-morphology";
import { headPoint, sculptedEar, sculptedHead } from "./player-sculpt";
import { anatomicalLimb, footballBoot } from "./rig-geometry";

const squad = Array.from({ length: 24 }, (_, i) => {
  const look = lookFor(`adult-${i}`, ["GK", "DF", "MF", "FW"][i % 4]!);
  return { look, p: proportionsFor(look) };
});

/** Half breadth of the head at a height, in metres. */
const breadth = (p: (typeof squad)[number]["p"], y: number, seed: number) =>
  Math.max(...Array.from({ length: 33 }, (_, i) => headPoint(p, y, (i / 32) * Math.PI, seed).x));

describe("adult proportions", () => {
  it("sets the pupils half way up the head and the mouth at three fifths below them", () => {
    const chin = -1.14;
    expect((FACE.eye - chin) / 2.28).toBeGreaterThan(0.49);
    expect((FACE.eye - chin) / 2.28).toBeLessThan(0.54);
    const mouth = (FACE.eye - FACE.mouth) / (FACE.eye - chin);
    expect(mouth).toBeGreaterThan(0.55);
    expect(mouth).toBeLessThan(0.62);
  });

  it("keeps every head taller than wide, widest over the ears and narrow at the chin", () => {
    for (const { look, p } of squad) {
      const skull = breadth(p, 0.4, look.seed);
      const cheek = breadth(p, -0.15, look.seed);
      const jaw = breadth(p, -0.7, look.seed);
      const chin = breadth(p, -1.02, look.seed);
      expect((skull * 2) / p.headH).toBeGreaterThan(0.58);
      expect((skull * 2) / p.headH).toBeLessThan(0.74);
      expect(cheek).toBeLessThan(skull * 1.02);
      expect(jaw).toBeLessThan(cheek * 0.95);
      expect(jaw).toBeGreaterThan(cheek * 0.66);
      expect(chin).toBeLessThan(jaw * 0.75);
    }
  });

  it("turns the throat in under the border of the jaw", () => {
    for (const { look, p } of squad) {
      // Below the angle of the jaw the side of the head goes in towards the neck.
      const angle = headPoint(p, -0.6, 1.3, look.seed);
      const throat = headPoint(p, -0.95, 1.3, look.seed);
      expect(throat.x).toBeLessThan(angle.x * 0.72);
    }
  });

  it("rounds the crown instead of ending it in a point", () => {
    const { look, p } = squad[0]!;
    const near = headPoint(p, 1.135, 0, look.seed);
    const far = headPoint(p, 1.1, 0, look.seed);
    const rise = (0.04 - 0.005) * p.headR;
    // A cone keeps its slope all the way up; a dome is nearly level at the pole.
    expect(rise / Math.abs(far.z - near.z)).toBeLessThan(0.45);
  });

  it("spans the ear from the brow to the base of the nose", () => {
    for (const { p } of squad.slice(0, 6))
      for (const side of [-1, 1]) {
        const ear = sculptedEar(p, side, true);
        ear.computeBoundingBox();
        const { min, max } = ear.boundingBox!;
        expect(max.y / p.headR).toBeCloseTo(FACE.brow - 0.02, 1);
        expect(min.y / p.headR).toBeCloseTo(-0.4, 1);
        ear.dispose();
      }
  });

  it("gives team-mates faces that differ by more than their hair", () => {
    const widths = squad.map(({ look }) => faceMorphology(look.seed));
    for (const [key, spread] of [
      ["jaw", 0.1],
      ["noseWidth", 0.04],
      ["lipVolume", 0.01],
    ] as const) {
      const values = widths.map((face) => face[key]);
      expect(Math.max(...values) - Math.min(...values), key).toBeGreaterThan(spread);
    }
  });

  it("darkens a light iris with the complexion around it and never touches a fair one", () => {
    const blue = "#3f6f8f";
    const shown = SKIN_TONES.map((skin) => new THREE.Color(irisTone({ eyeColor: blue, skin })));
    const fair = irisTone({ eyeColor: blue, skin: "#f3cfb0" });
    expect(fair).toBe(blue);
    const darkest = irisTone({ eyeColor: blue, skin: "#3f281e" });
    const tone = new THREE.Color(darkest);
    expect(tone.r).toBeGreaterThan(tone.b);
    for (const color of shown) expect(Number.isFinite(color.r + color.g + color.b)).toBe(true);
  });

  it("keeps thigh and shin one surface at a sculpted knee on both legs", () => {
    for (const side of [-1, 1] as const) {
      const thigh = anatomicalLimb("thigh", 0.45, 0.074, 20, false, undefined, side);
      const shin = anatomicalLimb("calf", 0.43, 0.074, 20, false, undefined, side);
      const a = thigh.getAttribute("position");
      const b = shin.getAttribute("position");
      const top = b.count - 21;
      let front = 0;
      for (let i = 0; i <= 20; i++) {
        expect(a.getX(i)).toBeCloseTo(b.getX(top + i), 6);
        expect(a.getZ(i)).toBeCloseTo(b.getZ(top + i), 6);
        front = Math.max(front, a.getZ(i));
      }
      // The kneecap stands in front of the ring the joint would have alone.
      expect(front).toBeGreaterThan(0.074 * 0.86);
      thigh.dispose();
      shin.dispose();
    }
  });

  it("stands the heel of the boot on its sole", () => {
    const { p } = squad[1]!;
    for (const side of [-1, 1] as const) {
      const upper = footballBoot(p.footLen, p.footH, 20, false, undefined, side);
      const sole = footballBoot(p.footLen, p.footH, 20, true, undefined, side);
      const lowest = (geometry: THREE.BufferGeometry, from: number, to: number) => {
        const position = geometry.getAttribute("position");
        let y = Infinity;
        for (let i = 0; i < position.count; i++) {
          const z = position.getZ(i) / p.footLen;
          if (z >= from && z <= to) y = Math.min(y, position.getY(i));
        }
        return y;
      };
      const plate = lowest(sole, -0.31, -0.2);
      expect(lowest(upper, -0.296, -0.25) - plate).toBeLessThan(p.footH * 0.12);
      upper.dispose();
      sole.dispose();
    }
  });

  it("keeps the head a closed, finite surface for every seed", () => {
    for (const { look, p } of squad) {
      const head = sculptedHead(p, look.seed, true, false);
      expect(Array.from(head.getAttribute("position").array).every(Number.isFinite)).toBe(true);
      expect(Array.from(head.getAttribute("normal").array).every(Number.isFinite)).toBe(true);
      head.dispose();
    }
  });
});
