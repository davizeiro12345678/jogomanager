import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { bowlTerraceGeometry } from "./stadium-bowl-geometry";
import { bowlLayout, bowlSeats } from "./stadium-bowl-layout";
import { stadiumChairGeometry } from "./stadium-seat-geometry";

const palette = { steel: "#9aa3ab", accent: "#c0202a" };

describe("modelled bowl", () => {
  it.each([4, 6, 9, 11, 14, 16])("closes a finite terrace for %i rings", (rings) => {
    const { concrete, paint } = bowlTerraceGeometry(bowlLayout(rings), palette);
    const triangles = (concrete.index!.count + paint.index!.count) / 3;
    expect(triangles).toBeGreaterThan(9_000);
    expect(triangles).toBeLessThan(80_000);
    const ray = new THREE.Raycaster();
    for (const geometry of [concrete, paint]) {
      for (const name of ["position", "color", "uv"])
        expect(geometry.getAttribute(name).array.every(Number.isFinite)).toBe(true);
      expect(geometry.boundingBox!.min.y).toBeGreaterThanOrEqual(0);
      // Nothing reaches the pitch or its surrounding boards.
      const solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      ray.set(new THREE.Vector3(30, 60, 20), new THREE.Vector3(0, -1, 0));
      expect(ray.intersectObject(new THREE.Mesh(geometry, solid))).toHaveLength(0);
    }
  });

  it("puts every chair on the front-facing tread below it, corners included", () => {
    const layout = bowlLayout(11);
    const seats = bowlSeats(layout);
    const mesh = new THREE.Mesh(
      bowlTerraceGeometry(layout, palette).concrete,
      new THREE.MeshBasicMaterial(),
    );
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    expect(seats.count).toBeGreaterThan(9_000);
    expect(new Set(seats.blocks)).toEqual(new Set([0, 1, 2, 3, 4, 5, 6, 7]));
    let checked = 0;
    for (let seat = 0; seat < seats.count; seat += 97) {
      const [x, y, z] = seats.positions.subarray(seat * 3, seat * 3 + 3) as unknown as number[];
      ray.set(new THREE.Vector3(x, y! + 0.2, z), down);
      const hit = ray.intersectObject(mesh)[0];
      // Straight chords between columns cut a corner by a few centimetres.
      if (!hit || Math.abs(hit.point.y - y!) > 0.02)
        throw new Error(`seat ${seat} floats at ${x},${y},${z}: ${hit?.point.y}`);
      checked++;
    }
    expect(checked).toBeGreaterThan(90);
  });

  it("models a light chair that faces the pitch", () => {
    const chair = stadiumChairGeometry();
    expect(chair.index!.count / 3).toBe(34);
    chair.computeBoundingBox();
    expect(chair.boundingBox!.max.y).toBeLessThan(0.85);
    expect(Math.abs(chair.boundingBox!.min.z)).toBeGreaterThan(chair.boundingBox!.max.z);
  });
});
