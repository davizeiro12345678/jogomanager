import { expect, it } from "vitest";
import { crowdBackdropRing } from "./crowd-backdrop-geometry";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { stadiumTierInstances } from "./stadium-tier-instances";

it.each([3, 5, 9])(
  "seats four stands from one non-repeating atlas, upright and in one %s-ring surface",
  (rings) => {
    const geometry = crowdBackdropRing(rings);
    try {
      expect(geometry.groups).toHaveLength(0);
      // One upright panel per row of heads: a single slope sheared every person.
      const rows = geometry.index!.count / (4 * 6);
      expect(rows).toBeGreaterThanOrEqual(rings * 1.5);
      expect(rows).toBeLessThanOrEqual(20);
      const bounds = geometry.boundingBox!;
      expect(bounds.min.y).toBeCloseTo(3.2, 5);
      // Heads clear the last real step by one standing height and no more.
      const steps = stadiumTierInstances(rings, FIELD_X, FIELD_Z).concrete.slice(0, rings * 4);
      const lastStep = Math.max(...steps.map((s) => s.position[1] + s.scale[1] / 2));
      expect(bounds.max.y).toBeGreaterThan(lastStep + 1.5);
      expect(bounds.max.y).toBeLessThan(lastStep + 2);
      // The last panel stands nearly upright, so it stops short of the full rake.
      const lean = (rings * 1.5 * 0.42) / rows;
      expect(bounds.max.x).toBeCloseTo(62 + rings * 1.5 - lean, 4);
      expect(bounds.min.x).toBeCloseTo(-bounds.max.x, 5);
      expect(bounds.max.z).toBeCloseTo(40.5 + rings * 1.5 - lean, 4);
      expect(bounds.min.z).toBeCloseTo(-bounds.max.z, 5);
      const uv = geometry.getAttribute("uv");
      // The visitors' end of the atlas (above 0.82) meets at the far left corner.
      const position = geometry.getAttribute("position");
      for (let i = 0; i < uv.count; i++) {
        const [x, z] = [position.getX(i), position.getZ(i)];
        const stand = Math.floor(i / (rows * 4));
        const far = stand === 0;
        const left = stand === 2;
        const corner = (far && x < 0) || (left && z < 0);
        expect(uv.getX(i) > 0.82).toBe(corner);
      }
    } finally {
      geometry.dispose();
    }
  },
);
