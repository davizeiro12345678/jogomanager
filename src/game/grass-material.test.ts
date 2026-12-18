import { describe, expect, it } from "vitest";
import * as THREE from "three";

import { createGrassBladeMaterial } from "./grass-material";

describe("createGrassBladeMaterial", () => {
  it("keeps the dynamic GLSL deformation on the WebGL2 path", () => {
    const { material } = createGrassBladeMaterial("#46824b", { webgl2: true });
    try {
      expect(Object.hasOwn(material, "onBeforeCompile")).toBe(true);
    } finally {
      material.dispose();
    }
  });

  it.each([true, false])(
    "takes blade colour from the instance, not a missing attribute (%s)",
    (webgl2) => {
      const { material } = createGrassBladeMaterial("#46824b", { webgl2 });
      expect(material.vertexColors).toBe(false);
      material.dispose();
    },
  );

  it("uses a standard material on the native WebGPU path", () => {
    const { material } = createGrassBladeMaterial("#46824b", { webgl2: false });
    try {
      expect(material).toBeInstanceOf(THREE.MeshStandardMaterial);
      expect(Object.hasOwn(material, "onBeforeCompile")).toBe(false);
      expect(material.customProgramCacheKey()).toContain("webgpu-standard");
    } finally {
      material.dispose();
    }
  });

  it.each([true, false])("uses darker, smoother grass when wet (WebGL2=%s)", (webgl2) => {
    const dry = createGrassBladeMaterial("#46824b", { webgl2 }).material;
    const rain = createGrassBladeMaterial("#46824b", { webgl2, wet: 0.85 }).material;
    const invalid = createGrassBladeMaterial("#46824b", { webgl2, wet: NaN }).material;
    try {
      expect(rain.color.g).toBeLessThan(dry.color.g);
      expect(rain.roughness).toBeLessThan(dry.roughness);
      expect(rain.roughness).toBeGreaterThan(0.7);
      expect(rain.transparent).toBe(false);
      expect(invalid.color.equals(dry.color)).toBe(true);
      expect(invalid.roughness).toBe(dry.roughness);
    } finally {
      dry.dispose();
      rain.dispose();
      invalid.dispose();
    }
  });
});

it("rejects grass contacts outside the influence radius before normalization", () => {
  const { material } = createGrassBladeMaterial();
  try {
    const shader = {
      uniforms: {},
      vertexShader: "#include <common>\n#include <begin_vertex>\n#include <color_vertex>",
      fragmentShader: "#include <common>\n#include <emissivemap_fragment>",
    };
    material.onBeforeCompile(
      shader as Parameters<typeof material.onBeforeCompile>[0],
      {} as Parameters<typeof material.onBeforeCompile>[1],
    );
    const guard = "if (dot(offset, offset) > 0.314) continue;";
    const guardIndex = shader.vertexShader.indexOf(guard);
    expect(guardIndex).toBeGreaterThanOrEqual(0);
    expect(guardIndex).toBeLessThan(shader.vertexShader.indexOf("length(offset)"));
    expect(guardIndex).toBeLessThan(shader.vertexShader.indexOf("normalize(offset"));
    expect(shader.vertexShader).toContain("smoothstep(0.12, 0.56, length(offset))");
    expect(shader.vertexShader).toContain("contact * 0.033 * h * h");
    expect(material.customProgramCacheKey()).toContain("v6:");
  } finally {
    material.dispose();
  }
});
