import { expect, it } from "vitest";
import * as THREE from "three";
import { weatherWindDrift } from "./weather-wind-direction";
import { initializeWeatherInstanceMatrices } from "./weather-instance-data";

it("aligns particles with the deterministic match wind on both pitch axes", () => {
  const oblique = weatherWindDrift(0.75, { x: 3, z: 4, strength01: 0.8 });
  expect(oblique.x).toBeCloseTo(0.45, 12);
  expect(oblique.z).toBeCloseTo(0.6, 12);
  expect(weatherWindDrift(0.4, { x: -2, z: 0, strength01: 0.5 })).toEqual({
    x: -0.4,
    z: 0,
  });
  expect(weatherWindDrift(0.4, { x: 0, z: -3, strength01: 0.8 })).toEqual({
    x: 0,
    z: -0.4,
  });
});

it("keeps legacy +X visuals when no physical wind is available and sanitizes invalid inputs", () => {
  expect(weatherWindDrift(0.5, undefined)).toEqual({ x: 0.5, z: 0 });
  expect(weatherWindDrift(0.5, { x: 0, z: 0, strength01: 0 })).toEqual({
    x: 0.5,
    z: 0,
  });
  expect(weatherWindDrift(NaN, { x: Infinity, z: NaN, strength01: 0 })).toEqual({
    x: 0,
    z: 0,
  });
});

it("tilts snow and rain within the existing instanced plane pool, including Z wind", () => {
  const out = new Float32Array(16);
  for (const [x, z] of [
    [0.3, 0.6],
    [-0.7, 0.2],
    [0, -1],
  ] as const) {
    initializeWeatherInstanceMatrices(out, true, x, z);
    const expected = new THREE.Object3D();
    expected.rotation.set(-z * 0.28, 0, x * 0.28);
    expected.updateMatrix();
    for (let i = 0; i < 16; i++)
      expect(out[i], `matrix ${i} for wind ${x},${z}`).toBeCloseTo(expected.matrix.elements[i]!, 5);
  }
});
