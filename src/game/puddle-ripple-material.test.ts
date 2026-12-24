import { expect, it } from "vitest";
import * as THREE from "three";
import { createPuddleRippleMaterial } from "./puddle-ripple-material";

it("ripples use a single existing puddle draw, unique per-instance phases and no additional textures", () => {
  const alpha = new THREE.Texture();
  const { material, uniforms } = createPuddleRippleMaterial(alpha, true);
  const source = THREE.ShaderLib.physical;
  const shader = {
    uniforms: { ...source.uniforms },
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
  };
  material.onBeforeCompile(
    shader as Parameters<typeof material.onBeforeCompile>[0],
    {} as THREE.WebGLRenderer,
  );
  expect(shader.uniforms).toHaveProperty("uPuddleTime", uniforms.uPuddleTime);
  expect(shader.vertexShader).toContain("instanceMatrix[3].x");
  expect(shader.vertexShader).toContain("vPuddlePhase");
  expect(shader.fragmentShader).toContain("puddleRipple");
  expect(shader.fragmentShader).toContain("material.clearcoatRoughness");
  expect(shader.fragmentShader).toContain("roughnessFactor");
  expect(shader.fragmentShader).not.toContain("texture2D(puddleRipple");
  expect(material.transparent).toBe(true);
  expect(material.depthWrite).toBe(false);
  expect(material.alphaMap).toBe(alpha);
  expect(material.roughness).toBeGreaterThan(0.1);
  uniforms.uPuddleTime.value = 12.25;
  expect(shader.uniforms["uPuddleTime"]!.value).toBe(12.25);
  material.dispose();
  alpha.dispose();
});

it("uses a WebGPU-compatible physical material without relying on GLSL hooks", () => {
  const mask = new THREE.Texture();
  const standard = createPuddleRippleMaterial(mask, false);
  expect(standard.material.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
  expect(standard.material.alphaMap).toBe(mask);
  expect(standard.material.customProgramCacheKey()).not.toBe(
    createPuddleRippleMaterial(mask, true).material.customProgramCacheKey(),
  );
  standard.material.dispose();
  mask.dispose();
});
