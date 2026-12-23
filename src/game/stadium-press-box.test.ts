import { describe, expect, it } from "vitest";

import { bowlLayout, pressBox, roofCanopyBoxes, type SideBox } from "./stadium-bowl-layout";
import { FIELD_Z } from "./sim-rules";

const touch = (a: SideBox, b: SideBox) =>
  Math.abs(a.y - b.y) < (a.height + b.height) / 2 && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2;

describe("press boxes of a two-tier bowl", () => {
  it.each([9, 10, 11, 12, 13, 14, 15, 16])("stand clear of the roof with %i rings", (rings) => {
    const box = pressBox(rings, true);
    const { slab, strip } = roofCanopyBoxes(rings);
    const bowl = bowlLayout(rings);
    expect(touch(box, slab)).toBe(false);
    // The lit strip is seen from the pitch: nothing may stand in front of it.
    expect(box.z - box.depth / 2).toBeGreaterThan(strip.z + strip.depth / 2);
    expect(box.y + box.height / 2).toBeLessThan(slab.y - slab.height / 2);
    // Behind the last row, and high enough for its windows to look over it.
    expect(box.z - box.depth / 2).toBeGreaterThan(FIELD_Z + 6.25 + bowl.maxOffset);
    expect(box.y + box.height / 2).toBeGreaterThan(bowl.topY + 1.8);
  });

  it("stay where they were for smaller and boxed stands", () => {
    expect(pressBox(8, true)).toEqual(pressBox(8, false));
    expect(pressBox(11, false).y).toBeCloseTo(16.75);
  });
});
