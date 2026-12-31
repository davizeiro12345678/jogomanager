import { expect, it } from "vitest";
import * as THREE from "three";

import { createGrassBladeMaterial } from "./grass-material";

it("takes blade colour from the instance, not a missing attribute", () => {
  const material = createGrassBladeMaterial("#46824b", 0);
  expect(material.vertexColors).toBe(false);
  // Native WebGPU ignores GLSL hooks: nothing here may depend on one.
  expect(material.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
  material.dispose();
});

it("uses darker, smoother grass when wet", () => {
  const dry = createGrassBladeMaterial("#46824b", 0);
  const rain = createGrassBladeMaterial("#46824b", 0.85);
  const invalid = createGrassBladeMaterial("#46824b", NaN);
  expect(rain.color.g).toBeLessThan(dry.color.g);
  expect(rain.roughness).toBeLessThan(dry.roughness);
  expect(rain.roughness).toBeGreaterThan(0.7);
  expect(rain.transparent).toBe(false);
  expect(invalid.color.equals(dry.color)).toBe(true);
  expect(invalid.roughness).toBe(dry.roughness);
  for (const material of [dry, rain, invalid]) material.dispose();
});
