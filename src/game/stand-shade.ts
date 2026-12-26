import * as THREE from "three";
import { BODY_LIGHT_CALL, BODY_LIGHT_GLSL } from "./athlete-body-light";

/** Edge and side of the shade on x and z; how far it leans per metre of height,
 * how deep it is and how round its corner. Every material below reads these;
 * zero outside a match. */
export const standShadeUniforms = {
  standEdge: { value: new THREE.Vector4() },
  standSun: { value: new THREE.Vector4() },
};

/** Share of the shade at a point `past` both of its edges by so many metres. The
 * sun is half a degree wide: thirty metres of throw blur the edge little. */
export const SHADE_EDGE_GLSL = /* glsl */ `
float shadeEdge(vec2 past, float turn) {
  past += turn;
  return smoothstep(-0.6, 0.6, length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - turn);
}`;

/** Light the stands leave on what they shade: the blue of the sky, no sun.
 * The grass and the sheet of the athletes' shadows both use it, so that the two
 * shades meet without a seam. */
export const STAND_TINT = "vec3(0.54, 0.62, 0.74)";

/** One where the sun reaches a point of the world, less inside the shade that the
 * grass draws there, with the tint it draws it in. A tall body leaves the shade
 * head first. */
export const STAND_SHADE_GLSL = /* glsl */ `${SHADE_EDGE_GLSL}
uniform vec4 standEdge; uniform vec4 standSun;
const vec3 standTint = ${STAND_TINT};
float standLight(vec3 p) {
  vec2 past = (p.xz - p.y * standSun.xy) * standEdge.zw - standEdge.xy;
  return 1.0 - shadeEdge(past, standSun.w) * standSun.z;
}`;

/** The stands are not in the shadow map, so the key light, always the first one,
 * dims by the same edge. What is left of it stands for the bright sky: a player
 * in the shade ends as dark and as blue as the turf around him. Of 4.6 units of
 * daylight on the ground 2.93 are the key's, which leaves it (STAND_TINT * 4.6 -
 * 1.67) / 2.93 there, plus 0.05 to set him off from the grass. With `body`, the
 * other limbs of an `AthleteSkeleton` shade the surface as well. */
export function dimUnderStands(
  shader: Pick<THREE.WebGLProgramParametersWithUniforms, "uniforms" | "fragmentShader">,
  body = false,
): void {
  Object.assign(shader.uniforms, standShadeUniforms);
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>${STAND_SHADE_GLSL}${body ? BODY_LIGHT_GLSL : ""}`,
    )
    .replace(
      "#include <lights_fragment_begin>",
      `vec3 shadeAt = cameraPosition - vViewPosition * mat3(viewMatrix);
    vec2 body = vec2(1.0);${body ? BODY_LIGHT_CALL : ""}
    ${THREE.ShaderChunk.lights_fragment_begin.replace(
      /getDirectionalLightInfo\(.*;/,
      `$&
    directLight.color *= UNROLLED_LOOP_INDEX == 0
      ? body.y * mix(vec3(0.33, 0.45, 0.64), vec3(1.0), standLight(shadeAt)) : vec3(body.x);`,
    )}`,
    )
    .replace(
      "#include <aomap_fragment>",
      `#include <aomap_fragment>
    // Light bounces between pale limbs, so white cloth darkens less than black.
    reflectedLight.indirectDiffuse *= pow(vec3(body.x), 1.0 - 0.5 * min(diffuseColor.rgb, 1.0));
    reflectedLight.indirectSpecular *= body.x;`,
    );
}

/** The same for a finished material, on top of any surface patch it carries. */
export function underStands<T extends THREE.Material>(material: T, body = false): T {
  if (!(material as unknown as THREE.MeshStandardMaterial).isMeshStandardMaterial) return material;
  const compile = material.onBeforeCompile;
  const programKey = material.customProgramCacheKey;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    dimUnderStands(shader, body);
  };
  material.customProgramCacheKey = () =>
    `${programKey.call(material)}|stands${body ? "-body" : ""}`;
  return material;
}
