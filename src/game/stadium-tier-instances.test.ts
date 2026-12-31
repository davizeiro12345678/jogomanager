import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { stadiumTierInstances } from "./stadium-tier-instances";
import { stadiumAisleCenters, STADIUM_STAIR_SUBSTEPS } from "./stadium-structure";

describe("stadium tier instances", () => {
  it("keeps every tier and real stair tread in three immutable mesh buckets", () => {
    const rings = 11;
    const { concrete, longitudinalSeats, endSeats } = stadiumTierInstances(rings, 52.5, 34);
    expect(concrete).toHaveLength(
      rings * 4 + 4 + stadiumAisleCenters(52.5).length * 2 * (rings - 1) * STADIUM_STAIR_SUBSTEPS,
    );
    expect(longitudinalSeats).toHaveLength(rings * 2);
    expect(endSeats).toHaveLength(rings * 2);
    const transform = new THREE.Object3D();
    for (const placement of [...concrete, ...longitudinalSeats, ...endSeats]) {
      transform.position.fromArray(placement.position);
      transform.scale.fromArray(placement.scale);
      transform.rotation.y = placement.rotationY;
      transform.updateMatrix();
      expect(transform.matrix.elements.every(Number.isFinite)).toBe(true);
      expect(transform.matrix.determinant()).toBeGreaterThan(0);
    }
  });

  it("preserves the facing direction and exact first/last tier placement", () => {
    const { concrete, longitudinalSeats, endSeats } = stadiumTierInstances(11, 52.5, 34);
    expect(concrete[0]!.position).toEqual([0, 1.28, -41]);
    expect(concrete[0]!.scale).toEqual([135, 1.45, 1.5]);
    expect(longitudinalSeats[0]!.rotationY).toBe(0);
    expect(longitudinalSeats[1]!.rotationY).toBe(Math.PI);
    expect(endSeats[0]!.rotationY).toBe(Math.PI / 2);
    expect(endSeats[1]!.rotationY).toBe(-Math.PI / 2);
    expect(longitudinalSeats.at(-1)!.position[2]).toBeCloseTo(56 - 0.78, 8);
    expect(longitudinalSeats.at(-1)!.position[1]).toBeCloseTo(15.9, 8);
  });

  it("closes the ground behind the last row, corners included", () => {
    for (const rings of [4, 7, 11]) {
      const walls = stadiumTierInstances(rings, 52.5, 34).concrete.slice(rings * 4, rings * 4 + 4);
      const long = walls.find(({ position }) => position[2] > 0)!;
      const end = walls.find(({ position }) => position[0] > 0)!;
      // Behind the last tread and above the heads of whoever stands on it.
      expect(long.position[2] - long.scale[2] / 2).toBeGreaterThan(34 + 6.25 + rings * 1.5);
      expect(long.position[1] + long.scale[1] / 2).toBeGreaterThan(2 + (rings - 1) * 1.45 + 2.5);
      expect(long.position[1] - long.scale[1] / 2).toBeCloseTo(0, 8);
      // No gap where the two walls meet.
      expect(long.scale[0] / 2).toBeGreaterThanOrEqual(end.position[0] + end.scale[0] / 2 - 1e-6);
      expect(end.scale[2] / 2).toBeGreaterThanOrEqual(long.position[2] - long.scale[2] / 2);
    }
  });

  it("lets every stair tread show above the terrace it stands on", () => {
    const rings = 7;
    const { concrete } = stadiumTierInstances(rings, 52.5, 34);
    const top = (box: { position: number[]; scale: number[] }) =>
      box.position[1]! + box.scale[1]! / 2;
    const rows = concrete.slice(0, rings * 4).filter(({ scale }) => scale[0] > 100);
    for (const step of concrete.slice(rings * 4 + 4)) {
      const under = rows.filter(
        ({ position, scale }) => Math.abs(position[2] - step.position[2]) < scale[2] / 2,
      );
      expect(under).toHaveLength(1);
      expect(top(step)).toBeGreaterThan(top(under[0]!) + 0.1);
      expect(top(step)).toBeLessThanOrEqual(top(under[0]!) + 1.451);
    }
  });

  it("supports empty tiers without phantom or negative instances", () => {
    for (const rings of [0, -1]) {
      const plan = stadiumTierInstances(rings, 52.5, 34);
      expect(Object.values(plan).every((bucket) => bucket.length === 0)).toBe(true);
    }
  });
});
