import * as THREE from "three";
import { CROWD_MOTION_GLSL } from "./crowd-motion";
import { STAND_LIGHT_APPLY, STAND_LIGHT_GLSL, createStandLight } from "./stadium-stand-light";

const uniform = <T>(value: T) => ({ value });

export function createBowlCrowdUniforms() {
  return {
    crowdTime: uniform(0),
    crowdPulse: uniform(0),
    crowdWave: uniform(0),
    crowdAgitation: uniform(0),
    crowdReactionOrigin: uniform(0),
    /** Lens in xyz and, in w, the radius handled by the close mesh. */
    crowdEye: uniform(new THREE.Vector4(0, 0, 0, 0)),
    ...createStandLight(),
  };
}
export type BowlCrowdUniforms = ReturnType<typeof createBowlCrowdUniforms>;

/**
 * Chairs and people of the modelled bowl. Two draws share this program: the far
 * mesh drops every seat inside `crowdEye.w` and the close mesh keeps only those,
 * so a seat is never drawn twice and never missing while the lens moves.
 */
export function bowlCrowdMaterial(
  uniforms: BowlCrowdUniforms,
  close: boolean,
): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.name = close ? "bowl-crowd-close" : "bowl-crowd-far";
  const crowdClose = { value: close ? 1 : 0 };
  material.customProgramCacheKey = () => "bowl-crowd-v2";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { crowdClose });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float crowdTime, crowdPulse, crowdWave, crowdAgitation, crowdReactionOrigin, crowdClose;
uniform vec4 crowdEye;
attribute float crowdRegion;
attribute vec3 crowdShirt;
attribute vec3 crowdSkin;
attribute vec3 crowdChair;
attribute vec2 crowdStyle;
varying vec2 vStandLight;
varying float vCrowdPhone;
${STAND_LIGHT_GLSL}
${CROWD_MOTION_GLSL}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        "#include <beginnormal_vertex>\nobjectNormal = crowdArticulate(objectNormal, true);",
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
bool crowdPerson = crowdRegion < 4.5;
if (crowdPerson) {
  float phase = instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 0.37;
  float lift = max(0.0, position.y + 0.6);
  transformed = crowdArticulate(transformed, false);
  // Build and height: a crowd of one silhouette reads as wallpaper.
  transformed.xz *= 0.93 + 0.17 * crowdStyle.x;
  transformed.y += (crowdStyle.y - 0.5) * 0.2 * lift;
  transformed.x += sin(crowdTime * (1.46 + 0.78 * crowdStyle.x) + phase) * 0.042 * lift;
  transformed.z += sin(crowdTime * 5.4 + phase) * crowdAgitation * 0.058 * lift;
  // Some lean on the rail or turn to a neighbour instead of facing the ball.
  float turn = (fract(crowdStyle.x * 7.31 + crowdStyle.y * 3.7) - 0.5) * 0.9 * step(-0.31, position.y);
  transformed.xz = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * transformed.xz;
  float ang = atan(instanceMatrix[3].z, instanceMatrix[3].x);
  float sectorDist = abs(mod(ang - crowdReactionOrigin + 3.14159265, 6.2831853) - 3.14159265);
  float ripple = 0.65 + 0.35 * sin(crowdTime * 5.2 - sectorDist * 2.4);
  transformed.y += abs(sin(crowdTime * (6.0 + crowdStyle.x) + phase)) * crowdPulse * 0.28 * ripple;
  float dw = abs(mod(ang - crowdWave + 3.14159265, 6.2831853) - 3.14159265);
  transformed.y += exp(-dw * dw * 5.0) * (0.1 + crowdPulse * 0.6);
}
bool crowdInside = distance(instanceMatrix[3].xyz, crowdEye.xyz) < crowdEye.w;
// Coincident vertices rasterise nothing: the cheapest way to skip an instance.
if ((crowdPerson && crowdSkin.r < 0.0) || crowdInside != (crowdClose > 0.5))
  transformed = vec3(0.0);`,
      )
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>
if (crowdRegion < 0.5) {
  // Hem, side panels and collar: shade the shirt as cloth over a body.
  vColor.rgb = crowdShirt * (0.8 + 0.24 * smoothstep(-0.32, 0.2, position.y));
} else if (crowdRegion < 1.5) vColor.rgb = max(crowdSkin, vec3(0.0));
else if (crowdRegion < 2.5) vColor.rgb = mix(vec3(0.021, 0.035, 0.049), vec3(0.17, 0.19, 0.22), crowdStyle.x * crowdStyle.y);
else if (crowdRegion < 3.5) vColor.rgb = mix(vec3(0.012, 0.009, 0.007), vec3(0.2, 0.105, 0.045), crowdStyle.y * crowdStyle.y * crowdStyle.y);
else if (crowdRegion < 4.5) {
  float bands = step(0.5, fract(position.x * 14.0 + crowdStyle.y * 2.0));
  // Only about a third of the ground wears a scarf; the rest keep a collar.
  vColor.rgb = crowdStyle.y > 0.64 ? mix(crowdShirt * 0.8, vec3(0.72, 0.7, 0.66), bands) : crowdShirt * 0.7;
} else vColor.rgb *= crowdChair;
// Neighbours and the row in front hide the light from laps, legs and pans.
float crowdUp = smoothstep(-0.75, 0.32, position.y);
vStandLight = standLight(instanceMatrix[3].xyz) * vec2(mix(0.1, 1.0, crowdUp * crowdUp), mix(0.24, 1.0, crowdUp));
// Few hands hold a lit telephone, and none for long.
float crowdPhone = fract(crowdStyle.x * 91.7 + crowdStyle.y * 37.3);
vCrowdPhone = standSun.w * step(1.5, crowdLimb.y) * step(0.965, crowdPhone) * step(0.0, crowdSkin.r)
  * smoothstep(0.35, 0.9, sin(crowdTime * 0.5 + crowdPhone * 900.0));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vStandLight;\nvarying float vCrowdPhone;",
      )
      .replace(
        "#include <lights_fragment_end>",
        `${STAND_LIGHT_APPLY}
totalEmissiveRadiance += vCrowdPhone * vec3(0.8, 0.95, 1.2);`,
      );
  };
  return material;
}
