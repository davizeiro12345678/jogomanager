import * as THREE from "three";
import { CROWD_MOTION_GLSL } from "./crowd-motion";
import { colorClash, type Kit, type KitPattern } from "./kits";
import { STAND_LIGHT_APPLY, STAND_LIGHT_GLSL, createStandLight } from "./stadium-stand-light";

const uniform = <T>(value: T) => ({ value });

export function createBowlCrowdUniforms() {
  return {
    crowdTime: uniform(0),
    crowdPulse: uniform(0),
    crowdAgitation: uniform(0),
    crowdOla: uniform(new THREE.Vector4(0, 0, 1, 0)),
    /** Second colour of each club's shirt and, in w, the print it draws. */
    crowdKitHome: uniform(new THREE.Vector4()),
    crowdKitAway: uniform(new THREE.Vector4()),
    /** Lens in xyz and, in w, the radius handled by the close mesh. */
    crowdEye: uniform(new THREE.Vector4(0, 0, 0, 0)),
    ...createStandLight(),
  };
}
export type BowlCrowdUniforms = ReturnType<typeof createBowlCrowdUniforms>;

const PRINTS: readonly KitPattern[] = ["solid", "stripes", "hoops", "halves", "sash", "band"];

/** Supporters wear the shirt of the match; a print too fine for a stand is plain. */
export function printCrowdKit(
  target: THREE.Vector4,
  { base, detail, pattern }: Kit,
  shirt: string,
) {
  // The cloth is dyed in the first colour of the club: a band of that same
  // colour, worn on white by the players, shows here in white.
  const { r, g, b } = new THREE.Color(colorClash(detail, shirt) ? base : detail);
  target.set(r * 0.8, g * 0.8, b * 0.8, Math.max(0, PRINTS.indexOf(pattern)));
}

/** Marks drawn on the body: the club's print on a shirt, features on a face. */
const CROWD_PRINT_GLSL = `#include <color_fragment>
float crowdGrain = max(fwidth(vCrowdAt.x), fwidth(vCrowdAt.y));
float crowdPrint = vCrowdKit.w < 1.5 ? sin(vCrowdAt.x * 46.0)
  : vCrowdKit.w < 2.5 ? sin(vCrowdAt.y * 46.0)
  : vCrowdKit.w < 3.5 ? vCrowdAt.x * 20.0
  : vCrowdKit.w < 4.5 ? 1.0 - abs(vCrowdAt.x + vCrowdAt.y * 0.8) * 20.0
  : 1.0 - abs(vCrowdAt.y - 0.08) * 20.0;
// Too far to draw, the print melts into the mean of both colours.
float crowdSoft = max(crowdGrain * 46.0, 0.05);
if (vCrowdAt.w > 1.5) {
  // Eyes, brows, mouth and, on some, a beard: only for a face seen up close.
  vec2 face = abs(vCrowdAt.xy - vec2(0.0, 0.478));
  float mark = 1.0 - smoothstep(0.007, 0.014, length(vec2(face.x - 0.036, face.y * 1.5)));
  mark = max(mark, 0.7 * step(abs(face.x - 0.037), 0.019) * (1.0 - smoothstep(0.004, 0.009, abs(vCrowdAt.y - 0.507))));
  mark = max(mark, 0.5 * step(face.x, 0.025) * (1.0 - smoothstep(0.003, 0.008, abs(vCrowdAt.y - 0.408))));
  mark *= step(0.03, vCrowdAt.z);
  mark = max(mark, 0.75 * step(2.57, vCrowdAt.w) * step(0.33, vCrowdAt.y) * (1.0 - smoothstep(0.42, 0.445, vCrowdAt.y)) * step(0.0, vCrowdAt.z));
  diffuseColor.rgb *= 1.0 - 0.85 * mark * (1.0 - smoothstep(0.006, 0.02, crowdGrain));
  // Hair starts lower at the nape, lower still when long; a few men have none.
  float edge = max(crowdGrain, 0.003);
  float line = mix(vCrowdAt.w < 2.285 ? 0.33 : 0.42, vCrowdAt.w > 2.76 ? 0.525 : 0.545, smoothstep(-0.04, 0.05, vCrowdAt.z)) + step(abs(vCrowdAt.w - 2.33), 0.03);
  diffuseColor.rgb = mix(diffuseColor.rgb, vCrowdHair, smoothstep(line - edge, line + edge, vCrowdAt.y));
} else if (vCrowdAt.w < -0.5 && vCrowdKit.w > 0.5) {
  diffuseColor.rgb = mix(diffuseColor.rgb, vCrowdKit.rgb, smoothstep(-crowdSoft, crowdSoft, crowdPrint));
}`;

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
  material.customProgramCacheKey = () => "bowl-crowd-v6";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { crowdClose });
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float crowdClose;
uniform vec4 crowdEye, crowdKitHome, crowdKitAway;
attribute float crowdRegion;
attribute vec3 crowdShirt;
attribute vec3 crowdSkin;
attribute vec3 crowdChair;
attribute vec2 crowdStyle;
varying vec2 vStandLight;
varying float vCrowdPhone;
varying vec4 vCrowdAt, vCrowdKit;
varying vec3 vCrowdHair;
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
  transformed.y += crowdLift();
}
bool crowdInside = distance(instanceMatrix[3].xyz, crowdEye.xyz) < crowdEye.w;
// Coincident vertices rasterise nothing: the cheapest way to skip an instance.
if ((crowdPerson && crowdSkin.r < 0.0) || crowdInside != (crowdClose > 0.5))
  transformed = vec3(0.0);`,
      )
      .replace(
        "#include <color_vertex>",
        `#include <color_vertex>
// The colour chunk runs first: the mood of the seat is read from here on.
crowdFeel();
vCrowdKit = mix(crowdKitHome, crowdKitAway, crowdVisitor);
vCrowdAt = vec4(position, 0.0);
// One draw decides caps, long hair and beards, the same in every frame.
float crowdLook = fract(crowdStyle.x * 17.31 + crowdStyle.y * 5.17);
vCrowdHair = mix(vec3(0.012, 0.009, 0.007), vec3(0.2, 0.105, 0.045), crowdStyle.y * crowdStyle.y * crowdStyle.y);
if (crowdRegion < 0.5) {
  vCrowdAt.w = -step(crowdChair.r, 0.0);
  // Hem, side panels and collar: shade the shirt as cloth over a body.
  vColor.rgb = crowdShirt * (0.8 + 0.24 * smoothstep(-0.32, 0.2, position.y));
} else if (crowdRegion < 1.5) {
  vColor.rgb = max(crowdSkin, vec3(0.0));
  if (crowdLimb.y < 0.5) {
    vCrowdAt.w = 2.0 + 0.95 * crowdLook;
    if (crowdLook > 0.8) vCrowdHair = crowdLook > 0.9 ? vCrowdKit.rgb : crowdShirt;
  }
}
else if (crowdRegion < 2.5) vColor.rgb = mix(vec3(0.021, 0.035, 0.049), vec3(0.17, 0.19, 0.22), crowdStyle.x * crowdStyle.y);
else if (crowdRegion < 3.5) vColor.rgb = vCrowdHair;
else if (crowdRegion < 4.5) {
  float bands = step(0.5, fract(position.x * 14.0 + crowdStyle.y * 2.0));
  // Only about a third of the ground wears a scarf; the rest keep a collar.
  vColor.rgb = crowdStyle.y > 0.64 ? mix(crowdShirt * 0.8, vec3(0.72, 0.7, 0.66), bands) : crowdShirt * 0.7;
} else vColor.rgb *= abs(crowdChair);
// Neighbours and the row in front hide the light from laps, legs and pans.
float crowdUp = smoothstep(-0.75, 0.32, position.y);
vStandLight = standLight(instanceMatrix[3].xyz) * vec2(mix(0.1, 1.0, crowdUp * crowdUp), mix(0.24, 1.0, crowdUp));
// Few hands hold a lit telephone, and none for long.
float crowdPhone = fract(crowdStyle.x * 91.7 + crowdStyle.y * 37.3);
vCrowdPhone = standSun.w * step(1.5, crowdLimb.y) * step(0.965 - 0.05 * crowdCheer, crowdPhone) * step(0.0, crowdSkin.r)
  * smoothstep(0.35, 0.9, sin(crowdTime * 0.5 + crowdPhone * 900.0));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec2 vStandLight;\nvarying float vCrowdPhone;\nvarying vec4 vCrowdAt, vCrowdKit;\nvarying vec3 vCrowdHair;",
      )
      .replace("#include <color_fragment>", CROWD_PRINT_GLSL)
      .replace(
        "#include <lights_fragment_end>",
        `${STAND_LIGHT_APPLY}
totalEmissiveRadiance += vCrowdPhone * vec3(0.8, 0.95, 1.2);`,
      );
  };
  return material;
}
