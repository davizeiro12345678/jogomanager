import { expect, it } from "vitest";
import { crowdBackdropRing } from "./crowd-backdrop-geometry";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { stadiumTierInstances } from "./stadium-tier-instances";

it.each([3, 5, 9])(
  "preserves four raked panels, a non-repeating atlas and eight triangles in one %s-ring surface",
  (rings) => {
    const geometry = crowdBackdropRing(rings);
    try {
      expect(geometry.groups).toHaveLength(0);
      expect(geometry.getAttribute("position").count).toBe(16);
      expect(geometry.index!.count).toBe(24);
      const bounds = geometry.boundingBox!;
      expect(bounds.min.y).toBeCloseTo(3.2, 5);
      // Heads clear the last real step by one standing height and no more.
      const steps = stadiumTierInstances(rings, FIELD_X, FIELD_Z).concrete;
      const lastStep = Math.max(...steps.map((s) => s.position[1] + s.scale[1] / 2));
      expect(bounds.max.y).toBeGreaterThan(lastStep + 1.5);
      expect(bounds.max.y).toBeLessThan(lastStep + 2);
      expect(bounds.max.x).toBeCloseTo(62 + rings * 1.5, 5);
      expect(bounds.min.x).toBeCloseTo(-bounds.max.x, 5);
      expect(bounds.max.z).toBeCloseTo(40.5 + rings * 1.5, 5);
      expect(bounds.min.z).toBeCloseTo(-bounds.max.z, 5);
      const uv = geometry.getAttribute("uv");
      expect(Math.max(...Array.from({ length: 8 }, (_, i) => uv.getX(i)))).toBe(1);
      expect(Math.max(...Array.from({ length: 8 }, (_, i) => uv.getX(i + 8)))).toBe(1);
    } finally {
      geometry.dispose();
    }
  },
);
