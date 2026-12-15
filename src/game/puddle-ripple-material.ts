import * as THREE from "three";

/** A single reflective surface for twelve instanced puddles. No additional
 * textures, geometry, particles or post passes. WebGPU retains the physical
 * reflection and alpha mask without unsupported WebGL shader hooks. */
export function createPuddleRippleMaterial(alphaMask: THREE.Texture, webgl2 = true, night = false) {
  const uniforms = {
    uPuddleTime: { value: 0 },
    uPuddleNight: { value: night ? 1 : 0 },
  };
  const material = new THREE.MeshPhysicalMaterial({
    color: "#0b1a14",
    alphaMap: alphaMask,
    roughness: 0.34,
    metalness: 0,
    clearcoat: 0.22,
    clearcoatRoughness: 0.3,
    transparent: true,
    opacity: 0.08,
    depthWrite: false,
    envMapIntensity: night ? 0.55 : 0.75,
  });
  material.customProgramCacheKey = () => (webgl2 ? "puddle-ripple-webgl-v3" : "puddle-native-v1");
  if (webgl2)
    material.onBeforeCompile = (shader) => {
      shader.uniforms["uPuddleTime"] = uniforms.uPuddleTime;
      shader.uniforms["uPuddleNight"] = uniforms.uPuddleNight;
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          [
            "#include <common>",
            "varying vec2 vPuddleUv;",
            "varying float vPuddlePhase;",
            "varying vec3 vPuddleWorld;",
          ].join("\n"),
        )
        .replace(
          "#include <begin_vertex>",
          [
            "#include <begin_vertex>",
            "vPuddleUv = uv;",
            "#ifdef USE_INSTANCING",
            "vPuddlePhase = fract(abs(instanceMatrix[3].x * 0.017 + instanceMatrix[3].z * 0.031));",
            "vPuddleWorld = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;",
            "#else",
            "vPuddlePhase = 0.37;",
            "vPuddleWorld = (modelMatrix * vec4(position, 1.0)).xyz;",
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
            "varying vec3 vPuddleWorld;",
            "uniform float uPuddleTime;",
            "uniform float uPuddleNight;",
          ].join("\n"),
        )
        .replace(
          "#include <map_fragment>",
          [
            "#include <map_fragment>",
            "// Three phase-shifted concentric raindrop rings with distinct frequencies.",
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
            "float phase3 = fract(vPuddlePhase * 7.19 + 0.23);",
            "vec2 rippleCenter3 = vec2(",
            "  0.22 + 0.56 * fract(phase3 * 4.13),",
            "  0.22 + 0.56 * fract(phase3 * 8.47));",
            "vec2 rippleDelta3 = (vPuddleUv - rippleCenter3) * vec2(1.05, 1.1);",
            "float rippleRadius3 = length(rippleDelta3);",
            "float rippleTravel3 = fract(uPuddleTime * 0.82 + phase3) * 0.28;",
            "float ringDistance3 = rippleRadius3 - rippleTravel3;",
            "float puddleRipple3 =",
            "  (1.0 - smoothstep(0.005, 0.028, abs(ringDistance3))) *",
            "  (1.0 - smoothstep(0.14, 0.30, rippleRadius3));",
            "float puddleRipple = max(max(puddleRipple1, puddleRipple2), puddleRipple3);",
            "diffuseColor.rgb *= 1.0 + 0.052 * puddleRipple;",
          ].join("\n"),
        )
        .replace(
          "#include <normal_fragment_maps>",
          [
            "#include <normal_fragment_maps>",
            "vec2 rippleGrad =",
            "  normalize(rippleDelta1 + 1e-4) * (sin(clamp(ringDistance1 * 68.0, -3.14159, 3.14159)) * puddleRipple1) +",
            "  normalize(rippleDelta2 + 1e-4) * (sin(clamp(ringDistance2 * 68.0, -3.14159, 3.14159)) * puddleRipple2) +",
            "  normalize(rippleDelta3 + 1e-4) * (sin(clamp(ringDistance3 * 96.0, -3.14159, 3.14159)) * puddleRipple3 * 0.85);",
            "normal = normalize(normal + (viewMatrix * vec4(rippleGrad.x, 0.0, rippleGrad.y, 0.0)).xyz * 0.30);",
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
        )
        .replace(
          "#include <opaque_fragment>",
          [
            "if (uPuddleNight > 0.5) {",
            "  vec3 pV = normalize(cameraPosition - vPuddleWorld);",
            "  vec3 pN = normalize(vec3(rippleGrad.x * 0.30, 1.0, rippleGrad.y * 0.30));",
            "  float pGlint = 0.0;",
            "  for (int ti = 0; ti < 4; ti++) {",
            "    vec2 s = vec2(ti < 2 ? -1.0 : 1.0, (ti == 0 || ti == 2) ? -1.0 : 1.0);",
            "    vec3 pL = normalize(vec3(s.x * 72.5, 28.5, s.y * 56.0) - vPuddleWorld);",
            "    vec3 pH = normalize(pL + pV);",
            "    float pNdh = max(dot(pN, pH), 0.0);",
            "    pGlint += pow(pNdh, 64.0);",
            "  }",
            "  float pFresnel = 0.08 + 0.92 * pow(1.0 - max(pV.y, 0.05), 4.0);",
            "  outgoingLight += vec3(0.88, 0.95, 1.0) * min(pGlint, 2.2) * pFresnel * (0.55 + 1.15 * puddleRipple);",
            "} else {",
            "  vec3 pV = normalize(cameraPosition - vPuddleWorld);",
            "  float daySheen = pow(1.0 - max(pV.y, 0.08), 3.6) * (0.25 + 0.75 * puddleRipple);",
            "  outgoingLight += vec3(0.74, 0.85, 0.94) * daySheen * 0.085;",
            "}",
            "#include <opaque_fragment>",
          ].join("\n"),
        );
    };
  return { material, uniforms };
}
