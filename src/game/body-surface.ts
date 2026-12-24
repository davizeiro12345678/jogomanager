import * as THREE from "three";

/** Smooth value noise of the skin surface. */
const SURFACE_NOISE = `
float surfaceNoise(vec2 p){
  vec2 cell=floor(p),f=fract(p);f*=f*(3.0-2.0*f);
  vec4 h=fract(sin(vec4(0.0,1.0,57.0,58.0)+cell.x+cell.y*57.0)*43758.5453);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
`;

/** A sleeve or a glove on the instanced skin material of a distant athlete: a
 * negative colour keeps the light and the pigment of the skin off it. */
export const coveredLimb = (color: THREE.Color) => color.multiplyScalar(-1);

/** Skin that scatters: red light travels furthest under the surface, so the
 * terminator warms before it darkens. The lights do it themselves, instead of
 * a tint added afterwards that glowed on every edge like wax. Pigment varies
 * and the oily zones break the highlight. No map or material is added. */
export function applySkinSurface(material: THREE.Material, wet = 0) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms["skinRainWet"] = { value: wet };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vSkinSurfaceUv;\nvarying vec2 vSkinKind;",
      )
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSkinSurfaceUv = uv;")
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>
      // Cut hairs painted on the geometry (red, which lips and cheeks keep), and
      // whether this is skin at all: see ` +
          "`coveredLimb`" +
          `.
      vSkinKind = vec2(0.0, 1.0);
      #ifdef USE_COLOR
        vSkinKind.x = clamp(1.0 - color.r, 0.0, 1.0);
      #endif
      #ifdef USE_INSTANCING_COLOR
        vSkinKind.y = step(0.0, dot(instanceColor, vec3(1.0)));
        vColor.rgb = abs(vColor.rgb);
      #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vSkinSurfaceUv;
varying vec2 vSkinKind;
uniform float skinRainWet;${SURFACE_NOISE}`,
      )
      .replace(
        "#include <lights_physical_pars_fragment>",
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(
          "reflectedLight.directDiffuse += irradiance *",
          `vec3 wrap = vec3(0.3, 0.1, 0.05) * vSkinKind.y;
	vec3 scatter = max(vec3(0.0), (dot(geometryNormal, directLight.direction) + wrap) / (1.0 + wrap));
	reflectedLight.directDiffuse += scatter * mix(vec3(1.0), sqrt(scatter), vSkinKind.y) * directLight.color *`,
        ),
      )
      .replace(
        "#include <lights_physical_fragment>",
        `float mottle = surfaceNoise(vSkinSurfaceUv * vec2(23.0, 17.0)) * 0.6
        + surfaceNoise(vSkinSurfaceUv * vec2(71.0, 53.0)) * 0.4;
      // Pores and down only where a close camera can resolve them.
      vec2 pore = vSkinSurfaceUv * vec2(520.0, 340.0);
      float grain = (surfaceNoise(pore) - 0.5) * (1.0 - smoothstep(0.5, 1.6, length(fwidth(pore))));
      mottle += grain;
      // Cut hairs speckle and dull the skin, so a shaved scalp or jaw does not
      // shine like a painted one.
      float stubble = vSkinKind.x;
      diffuseColor.rgb *= 1.0 + stubble * grain;
      diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.05, 1.03, 1.02), vec3(0.97, 0.89, 0.87), mottle), vSkinKind.y);
      #include <lights_physical_fragment>
      float faceFront = 1.0 - smoothstep(0.08, 0.24, min(vSkinSurfaceUv.x, 1.0 - vSkinSurfaceUv.x));
      float faceTZone = faceFront * (exp(-pow(abs((vSkinSurfaceUv.y - 0.72) / 0.13), 2.0))
        + 0.75 * exp(-pow(abs((vSkinSurfaceUv.y - 0.48) / 0.11), 2.0)));
      material.roughness = clamp(material.roughness + vSkinKind.y * (stubble * 0.3 + (mottle - 0.5) * 0.22
        - faceTZone * (0.07 + skinRainWet * 0.16)), 0.34, 1.0);
      #ifdef USE_CLEARCOAT
        material.clearcoat *= 1.0 - stubble;
        material.clearcoatRoughness = max(0.16, material.clearcoatRoughness - faceTZone * (0.08 + skinRainWet * 0.16));
      #endif`,
      );
  };
  material.customProgramCacheKey = () => "skin-scatter-v11";
}
