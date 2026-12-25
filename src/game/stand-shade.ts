import * as THREE from "three";
import { BODY_LIGHT_CALL, BODY_LIGHT_GLSL } from "./athlete-body-light";
import { roofPitchShade } from "./broadcast-surface";
import { matchLighting } from "./match-lighting";
import type { TimeOfDay, Weather } from "./matchday";
import { FIELD_X, FIELD_Z } from "./sim-rules";

/** Edge and side of the shade on x and z; how far it leans per metre of height
 * and how deep it is. Every material below reads these; zero outside a match. */
export const standShadeUniforms = {
  standEdge: { value: new THREE.Vector4() },
  standSun: { value: new THREE.Vector3() },
};

/** Call when the light or the stadium changes; without `time` there is no shade. */
export function setStandShade(time?: TimeOfDay, weather: Weather = "seco", rings = 14): void {
  const { keyPosition, standShade } = matchLighting(time ?? "noite", weather, false);
  const shade = roofPitchShade(keyPosition, [FIELD_X, FIELD_Z], rings, standShade);
  const [x, y, z] = keyPosition;
  standShadeUniforms.standEdge.value.set(shade.edgeX, shade.edgeZ, shade.sideX, shade.sideZ);
  standShadeUniforms.standSun.value.set(x / y, z / y, shade.strength);
}

/** One where the sun reaches a point of the world, less inside the shade that the
 * grass draws there, with the tint it draws it in. A tall body leaves the shade
 * head first. */
export const STAND_SHADE_GLSL = /* glsl */ `
uniform vec4 standEdge; uniform vec3 standSun;
const vec3 standTint = vec3(0.46, 0.56, 0.67);
float standLight(vec3 p) {
  vec2 roof = smoothstep(-0.6, 0.6, (p.xz - p.y * standSun.xy) * standEdge.zw - standEdge.xy);
  return 1.0 - max(roof.x, roof.y) * standSun.z;
}`;

/** The stands are not in the shadow map, so the key light, always the first one,
 * dims by the same edge. What is left of it stands for the bright sky: a player
 * in the shade ends as dark and as blue as the turf around him. With `body`, the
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
      ? body.y * mix(vec3(0.2, 0.36, 0.52), vec3(1.0), standLight(shadeAt)) : vec3(body.x);`,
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
