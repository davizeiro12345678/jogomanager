import * as THREE from "three";

/** A single reflective surface for twelve instanced puddles. No additional
 * textures, geometry, particles or post passes. WebGPU retains the physical
 * reflection and alpha mask without unsupported WebGL shader hooks. */
export function createPuddleRippleMaterial(alphaMask: THREE.Texture, webgl2 = true) {
  const uniforms = { uPuddleTime: { value: 0 } };
  const material = new THREE.MeshPhysicalMaterial({
    color: "#496a60",
    alphaMap: alphaMask,
    roughness: 0.18,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    envMapIntensity: 1.35,
  });
  material.customProgramCacheKey = () => (webgl2 ? "puddle-ripple-webgl-v1" : "puddle-native-v1");
  if (webgl2)
    material.onBeforeCompile = (shader) => {
      shader.uniforms["uPuddleTime"] = uniforms.uPuddleTime;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          ["#include <common>", "varying vec2 vPuddleUv;", "varying float vPuddlePhase;"].join(
            "\n",
          ),
        )
        .replace(
          "#include <begin_vertex>",
          [
            "#include <begin_vertex>",
            "vPuddleUv = uv;",
            "#ifdef USE_INSTANCING",
            "vPuddlePhase = fract(abs(instanceMatrix[3].x * 0.017 + instanceMatrix[3].z * 0.031));",
            "#else",
            "vPuddlePhase = 0.37;",
            "#endif",
          ].join("\n"),
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          [
            "#include <common>",
            "varying vec2 vPuddleUv;",
            "varying float vPuddlePhase;",
            "uniform float uPuddleTime;",
          ].join("\n"),
        )
        .replace(
          "#include <map_fragment>",
          [
            "#include <map_fragment>",
            "// Localized, seeded rain rings with different instance phases.",
            "vec2 rippleCenter = vec2(",
            "  0.32 + 0.35 * vPuddlePhase,",
            "  0.30 + 0.40 * fract(vPuddlePhase * 5.13));",
            "float rippleRadius = length((vPuddleUv - rippleCenter) * vec2(1.0, 1.2));",
            "float rippleTravel = fract(uPuddleTime * 0.42 + vPuddlePhase) * 0.45;",
            "float ringDistance = abs(rippleRadius - rippleTravel);",
            "float puddleRipple =",
            "  (1.0 - smoothstep(0.008, 0.046, ringDistance)) *",
            "  (1.0 - smoothstep(0.25, 0.49, rippleRadius));",
            "diffuseColor.rgb *= 1.0 + 0.028 * puddleRipple;",
          ].join("\n"),
        )
        .replace(
          "#include <roughnessmap_fragment>",
          [
            "#include <roughnessmap_fragment>",
            "roughnessFactor = clamp(roughnessFactor + puddleRipple * 0.065, 0.12, 0.5);",
          ].join("\n"),
        )
        .replace(
          "#include <lights_physical_fragment>",
          [
            "#include <lights_physical_fragment>",
            "#ifdef USE_CLEARCOAT",
            "material.clearcoatRoughness = clamp(",
            "  material.clearcoatRoughness + puddleRipple * 0.075, 0.05, 0.35);",
            "#endif",
          ].join("\n"),
        );
    };
  return { material, uniforms };
}
