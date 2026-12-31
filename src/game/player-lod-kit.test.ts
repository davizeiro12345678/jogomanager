import { expect, it } from "vitest";
import * as THREE from "three";
import { applyLowKitShader, lowKitPattern } from "./player-lod-kit";

it("preserves club identity in the instance shader without maps or extra draws", () => {
  const material = new THREE.MeshStandardMaterial();
  applyLowKitShader(material);
  const source = THREE.ShaderLib.standard;
  const shader = {
    uniforms: { ...source.uniforms },
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
  };
  material.onBeforeCompile(
    shader as Parameters<typeof material.onBeforeCompile>[0],
    {} as THREE.WebGLRenderer,
  );
  expect(shader.vertexShader).toContain("attribute vec4 lowKit");
  expect(shader.fragmentShader).toContain("fwidth(coordinate)");
  expect(material.map).toBeNull();
  expect(lowKitPattern("stripes")).not.toBe(lowKitPattern("hoops"));
  expect(lowKitPattern("solid")).toBe(0);
  material.dispose();
});

it("separates the instanced shirt print shader and unpacks each source independently", () => {
  const base = new THREE.MeshStandardMaterial();
  const printed = new THREE.MeshStandardMaterial();
  const atlas = new THREE.Texture();
  applyLowKitShader(base);
  applyLowKitShader(printed, 0.4, atlas);
  expect(printed.customProgramCacheKey()).not.toEqual(base.customProgramCacheKey());
  const shader = {
    ...THREE.ShaderLib.standard,
    uniforms: { ...THREE.ShaderLib.standard.uniforms },
  } as Parameters<typeof printed.onBeforeCompile>[0];
  printed.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  expect(shader.uniforms["uShirtPrint"]?.value).toBe(atlas);
  expect(shader.vertexShader).toContain("floor(lowKit.a/8.)");
  expect(shader.vertexShader).toContain("mod(lowKit.a,8.)");
  expect(shader.fragmentShader).toContain("texture2D(uShirtPrint");
  base.dispose();
  printed.dispose();
  atlas.dispose();
});
