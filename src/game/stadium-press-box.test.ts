import { describe, expect, it } from "vitest";

import { buildArenaArchitecture } from "@/components/game/stadium/arena-architecture-builder";
import { FIELD_Z } from "./sim-rules";
import { bowlLayout, pressBox } from "./stadium-bowl-layout";

describe("press boxes of the modelled bowl", () => {
  it.each([4, 6, 8, 9, 11, 13, 16])("look over the last row with %i rings", (rings) => {
    const box = pressBox(rings, true);
    const bowl = bowlLayout(rings);
    // Behind the parapet that closes the bowl, never on top of the back rows.
    expect(box.z - box.depth / 2).toBeGreaterThan(FIELD_Z + 6.25 + bowl.maxOffset + 0.3);
    expect(box.y + box.height / 2).toBeGreaterThan(bowl.topY + 3);
    expect(box.y - box.height / 2).toBeLessThan(bowl.topY + 1.15);
    // Under the beams of the roof: these hang a metre below it.
    expect(box.y + box.height / 2).toBeLessThan(bowl.roofY - 1);
  });

  it("stay where they were among the boxed terraces", () => {
    expect(pressBox(11, false).y).toBeCloseTo(16.75);
  });
});

describe("a ground with one covered stand", () => {
  it.each([4, 6, 9, 11])("stands on columns and covers seats with %i rings", (rings) => {
    const { meshes, cameraSideMeshes, materials } = buildArenaArchitecture(
      rings,
      "#329954",
      false,
      "traditional",
      "parcial",
      "modelled",
    );
    // Slab, steel and club line share the finishes of the building.
    expect(meshes.length).toBeLessThanOrEqual(3);
    expect(cameraSideMeshes).toHaveLength(0);
    const [slab, steel] = materials.map((material) => {
      const geometry = meshes.find((mesh) => mesh.material === material)!.geometry;
      geometry.computeBoundingBox();
      return geometry.boundingBox!;
    });
    expect(steel!.min.y).toBeCloseTo(0, 5);
    const { maxOffset, topY } = bowlLayout(rings);
    const lastRow = -(FIELD_Z + 6.25 + maxOffset);
    // Its front edge hangs over the seats and its back reaches past the last one.
    expect(slab!.max.z).toBeGreaterThan(lastRow + rings * 0.5);
    expect(slab!.min.z).toBeLessThan(lastRow);
    expect(slab!.min.y).toBeGreaterThan(topY + 2.5);
    for (const { geometry } of meshes) {
      geometry.computeBoundingBox();
      expect(geometry.boundingBox!.max.z).toBeLessThan(0);
      geometry.dispose();
    }
    materials.forEach((material) => material.dispose());
  });
});
