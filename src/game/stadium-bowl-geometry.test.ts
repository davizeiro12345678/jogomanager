import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { bowlRibbonGeometry, bowlTerraceGeometry } from "./stadium-bowl-geometry";
import { bowlLayout, bowlSeats, bowlSidePoint } from "./stadium-bowl-layout";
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

  it("walls every portal up to the steps, so no sky shows through", () => {
    const layout = bowlLayout(11);
    // Front faces only: a panel turned inside out would not be drawn either.
    const mesh = new THREE.Mesh(
      bowlTerraceGeometry(layout, palette).concrete,
      new THREE.MeshBasicMaterial(),
    );
    const portals = layout.gaps.filter(({ kind }) => kind === "vomitory");
    expect(portals.length).toBeGreaterThan(12);
    for (const { side, at, half, from, to } of portals) {
      const { x, z, nx, nz } = bowlSidePoint(side, at);
      for (const { offset, y } of layout.rows.slice(from, to + 1)) {
        const start = new THREE.Vector3(x + nx * (offset + 0.1), y - 0.06, z + nz * (offset + 0.1));
        for (const way of [-1, 1]) {
          const ray = new THREE.Raycaster(start, new THREE.Vector3(-nz * way, 0, nx * way));
          expect(ray.intersectObject(mesh)[0]?.distance).toBeCloseTo(half, 3);
        }
      }
    }
  });

  it("closes a ring of screens on the balcony, in whole prints", () => {
    expect(bowlRibbonGeometry(bowlLayout(6))).toBeNull();
    for (const rings of [9, 11, 16]) {
      const layout = bowlLayout(rings);
      const ring = bowlRibbonGeometry(layout)!;
      const position = ring.getAttribute("position");
      const uv = ring.getAttribute("uv");
      const last = position.count / 2 - 1;
      for (const axis of [0, 1, 2])
        expect(position.getComponent(last, axis)).toBeCloseTo(position.getComponent(0, axis), 4);
      expect(uv.getX(0)).toBe(0);
      expect(uv.getX(last)).toBeGreaterThan(8);
      expect(uv.getX(last) % 1).toBeCloseTo(0, 5);
      // The name of the club keeps its width around the corners.
      let width: number | undefined;
      for (let i = 0; i < last; i++) {
        const metres = Math.hypot(
          position.getX(i + 1) - position.getX(i),
          position.getZ(i + 1) - position.getZ(i),
        );
        const print = uv.getX(i + 1) - uv.getX(i);
        expect(metres / print).toBeGreaterThan(26);
        expect(metres / print).toBeLessThan(38);
        width ??= metres / print;
        expect(metres / print).toBeCloseTo(width, 1);
      }
      // It hangs between the soffit and the feet of the first upper row.
      const upper = layout.rows[layout.lowerRows]!;
      expect(position.getY(0)).toBeLessThan(upper.y);
      expect(position.getY(position.count - 1)).toBeGreaterThan(upper.y - 1.27);
      // Its lit side looks at the pitch.
      const ray = new THREE.Raycaster(
        new THREE.Vector3(3, upper.y - 0.7, 0),
        new THREE.Vector3(0, 0, 1),
      );
      expect(ray.intersectObject(new THREE.Mesh(ring, new THREE.MeshBasicMaterial()))).toHaveLength(
        1,
      );
    }
  });

  it("models a light chair that faces the pitch", () => {
    const chair = stadiumChairGeometry();
    expect(chair.index!.count / 3).toBe(34);
    chair.computeBoundingBox();
    expect(chair.boundingBox!.max.y).toBeLessThan(0.85);
    expect(Math.abs(chair.boundingBox!.min.z)).toBeGreaterThan(chair.boundingBox!.max.z);
  });
});
