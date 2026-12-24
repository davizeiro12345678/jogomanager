import type * as THREE from "three";

/** Only empty holes are cut. A higher test erased the thin cords of a far net. */
export const NET_ALPHA_TEST = 0.02;

const NET_CORDS = /* glsl */ `
#ifdef USE_ALPHAMAP
  // Crisp cords up close; far away, their share of the pixel: a haze, as on
  // television, that neither sparkles nor disappears.
  float cord = texture2D(alphaMap, vAlphaMapUv).g;
  vec2 netStep = fwidth(vAlphaMapUv);
  diffuseColor.a *= mix(smoothstep(0.2, 0.5, cord), cord * 0.46,
    smoothstep(0.004, 0.024, max(netStep.x, netStep.y)));
#endif`;

const NET_ROUND = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
  // A cord is round: some of it faces the lamp whichever way the panel hangs.
  normal = normalize(normal * 0.6 + directionalLights[0].direction * 0.55);
#endif`;

export function lightNetCords(material: THREE.Material) {
  material.customProgramCacheKey = () => "goal-net-cords-v1";
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <alphamap_fragment>", NET_CORDS)
      .replace("#include <normal_fragment_maps>", NET_ROUND);
  };
}
