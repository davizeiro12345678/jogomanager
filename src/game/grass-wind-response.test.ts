import { expect, it } from "vitest";
import * as THREE from "three";
import { updateGrassWindResponse } from "./grass-wind-response";

it("smoothly follows real wind direction and strength without snapping blade shading", () => {
  const uniforms = {
    uWind: { value: 0.4 },
    uWindDirection: { value: new THREE.Vector2(1, 0) },
  };
  const first = updateGrassWindResponse(uniforms, { x: -1, z: 0, strength01: 1 }, 1 / 60);
  expect(first).toBe(uniforms);
  expect(uniforms.uWind.value).toBeGreaterThan(0.4);
  expect(uniforms.uWind.value).toBeLessThan(1.6);
  expect(uniforms.uWindDirection.value.x).toBeGreaterThan(0.95);
  for (let i = 0; i < 180; i++)
    updateGrassWindResponse(uniforms, { x: -1, z: 0, strength01: 1 }, 1 / 60);
  expect(uniforms.uWindDirection.value.x).toBeLessThan(-0.99);
  expect(uniforms.uWind.value).toBeCloseTo(1.6, 2);
  expect(uniforms.uWindDirection.value.length()).toBeCloseTo(1, 9);
});

it("remains finite across zero wind, dropped frames and invalid input", () => {
  const uniforms = {
    uWind: { value: 0.75 },
    uWindDirection: { value: new THREE.Vector2(0, 1) },
  };
  updateGrassWindResponse(uniforms, { x: 0, z: 0, strength01: NaN }, Infinity);
  expect(uniforms.uWind.value).toBe(0.75);
  expect(uniforms.uWindDirection.value.toArray()).toEqual([0, 1]);
  updateGrassWindResponse(uniforms, { x: NaN, z: Infinity, strength01: Infinity }, 3);
  expect(uniforms.uWindDirection.value.length()).toBeCloseTo(1, 9);
  expect(uniforms.uWind.value).toBeGreaterThan(0);
  expect(uniforms.uWind.value).toBeLessThanOrEqual(1.6);
  updateGrassWindResponse(uniforms, undefined, 1 / 30);
  expect(Number.isFinite(uniforms.uWind.value)).toBe(true);
  expect(uniforms.uWindDirection.value.length()).toBeCloseTo(1, 9);
});
