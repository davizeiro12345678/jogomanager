import * as THREE from "three";

/** A single reflective surface for twelve instanced puddles. No additional
 * textures, geometry, particles or post passes. WebGPU retains the physical
 * reflection and alpha mask without unsupported WebGL shader hooks. */
export function createPuddleRippleMaterial(alphaMask: THREE.Texture, webgl2 = true, night = false) {
  const uniforms = { uPuddleTime: { value: 0 } };
  const material = new THREE.MeshPhysicalMaterial({
    color: "#0b1a14",
    alphaMap: alphaMask,
    roughness: 0.38,
    metalness: 0,
    clearcoat: 0.18,
    clearcoatRoughness: 0.34,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    envMapIntensity: night ? 0.55 : 0.75,
  });
  material.customProgramCacheKey = () => (webgl2 ? "puddle-ripple-webgl-v2" : "puddle-native-v1");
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
            "// Two phase-shifted concentric rain rings with different instance phases.",
            "vec2 rippleCenter1 = vec2(",
            "  0.32 + 0.35 * vPuddlePhase,",
            "  0.30 + 0.40 * fract(vPuddlePhase * 5.13));",
            "vec2 rippleDelta1 = (vPuddleUv - rippleCenter1) * vec2(1.0, 1.2);",
            "float rippleRadius1 = length(rippleDelta1);",
            "float rippleTravel1 = fract(uPuddleTime * 0.42 + vPuddlePhase) * 0.45;",
            "float ringDistance1 = rippleRadius1 - rippleTravel1;",
            "float puddleRipple1 =",
            "  (1.0 - smoothstep(0.008, 0.046, abs(ringDistance1))) *",
            "  (1.0 - smoothstep(0.25, 0.49, rippleRadius1));",
            "float phase2 = fract(vPuddlePhase * 3.71 + 0.5);",
            "vec2 rippleCenter2 = vec2(",
            "  0.25 + 0.50 * fract(phase2 * 2.37),",
            "  0.25 + 0.50 * fract(phase2 * 6.19));",
            "vec2 rippleDelta2 = (vPuddleUv - rippleCenter2) * vec2(1.15, 1.0);",
            "float rippleRadius2 = length(rippleDelta2);",
            "float rippleTravel2 = fract(uPuddleTime * 0.51 + phase2) * 0.42;",
            "float ringDistance2 = rippleRadius2 - rippleTravel2;",
            "float puddleRipple2 =",
            "  (1.0 - smoothstep(0.008, 0.044, abs(ringDistance2))) *",
            "  (1.0 - smoothstep(0.22, 0.46, rippleRadius2));",
            "float puddleRipple = max(puddleRipple1, puddleRipple2);",
            "diffuseColor.rgb *= 1.0 + 0.028 * puddleRipple;",
          ].join("\n"),
        )
        .replace(
          "#include <normal_fragment_maps>",
          [
            "#include <normal_fragment_maps>",
            "vec2 rippleGrad =",
            "  normalize(rippleDelta1 + 1e-4) * (sin(clamp(ringDistance1 * 68.0, -3.14159, 3.14159)) * puddleRipple1) +",
            "  normalize(rippleDelta2 + 1e-4) * (sin(clamp(ringDistance2 * 68.0, -3.14159, 3.14159)) * puddleRipple2);",
            "normal = normalize(normal + (viewMatrix * vec4(rippleGrad.x, 0.0, rippleGrad.y, 0.0)).xyz * 0.22);",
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
