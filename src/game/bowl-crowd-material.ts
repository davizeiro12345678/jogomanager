import * as THREE from "three";
import { CROWD_MOTION_GLSL } from "./crowd-motion";
import { colorClash, type Kit, type KitPattern } from "./kits";
import { BOWL_FRONT } from "./stadium-bowl-layout";
import { STAND_LIGHT_GLSL, createStandLight } from "./stadium-stand-light";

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
  // From afar a dark stripe would turn a bright shirt into mud: it keeps less.
  float worn = 1.0 - 0.4 * smoothstep(0.35, 1.2, crowdSoft) * step(luminance(vCrowdKit.rgb), luminance(diffuseColor.rgb));
  diffuseColor.rgb = mix(diffuseColor.rgb, vCrowdKit.rgb, worn * smoothstep(-crowdSoft, crowdSoft, crowdPrint));
}`;

/**
 * Light on one vertex. The lamps of the scene stand over the pitch and leave
 * whole stands in the dark, so the crowd adds up its own: key, air and grass.
 */
const CROWD_SHINE_GLSL = `
vec3 crowdShine(vec3 normalAt, float shade) {
  vec2 share = standLight(instanceMatrix[3].xyz);
  // Every seat looks at the pitch along its own z.
  vec3 face = instanceMatrix[2].xyz;
  vec3 n = normalize(mat3(instanceMatrix) * normalAt);
  bool night = standSun.w > 0.5;
  // Four masts together shine from above the pitch, whatever the stand.
  float lit = dot(n, night ? face * 0.75 + vec3(0.0, 0.66, 0.0) : standSun.xyz);
  vec3 light = standKey * max(lit * 0.85 + 0.15, 0.0) * share.x * (night ? 1.0 : 0.8)
    + standAir * share.y * max(0.42 + 0.58 * n.y, 0.0);
  float grass = 0.55 + 0.45 * dot(n, face * 0.8 - vec3(0.0, 0.6, 0.0));
  return light * shade + standPitch * grass * (0.5 + 0.5 * shade);
}`;

/**
 * Chairs and people of the modelled bowl. Two draws share this program: the far
 * mesh drops every seat inside `crowdEye.w` and the close mesh keeps only those,
 * so a seat is never drawn twice and never missing while the lens moves.
 */
export function bowlCrowdMaterial(
  uniforms: BowlCrowdUniforms,
  close: boolean,
): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    // Sleeves and hems are open: only the close model can show their inside.
    side: close ? THREE.DoubleSide : THREE.FrontSide,
  });
  material.name = close ? "bowl-crowd-close" : "bowl-crowd-far";
  const crowdClose = { value: close ? 1 : 0 };
  material.customProgramCacheKey = () => "bowl-crowd-v7";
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
/** Light in rgb and, in w, the glow of a telephone. */
varying vec4 vCrowdLight;
varying vec4 vCrowdAt, vCrowdKit;
varying vec3 vCrowdHair;
${STAND_LIGHT_GLSL}
${CROWD_MOTION_GLSL}${CROWD_SHINE_GLSL}`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vec3 seat = instanceMatrix[3].xyz;
bool crowdPerson = crowdRegion < 4.5;
bool crowdInside = distance(seat, crowdEye.xyz) < crowdEye.w;
if ((crowdPerson && crowdSkin.r < 0.0) || crowdInside != (crowdClose > 0.5)) {
  // Coincident vertices rasterise nothing: the cheapest way to skip an instance.
  transformed = vec3(0.0);
} else {
vec3 crowdNormal = normal;
if (crowdPerson) {
  float phase = seat.x * 0.71 + seat.z * 0.37;
  float lift = max(0.0, position.y + 0.6);
  transformed = crowdArticulate(transformed, false);
  crowdNormal = crowdArticulate(crowdNormal, true);
  // Build and height: a crowd of one silhouette reads as wallpaper.
  transformed.xz *= 0.93 + 0.17 * crowdStyle.x;
  transformed.y += (crowdStyle.y - 0.5) * 0.2 * lift;
  transformed.x += sin(crowdTime * (1.46 + 0.78 * crowdStyle.x) + phase) * 0.042 * lift;
  transformed.z += sin(crowdTime * 5.4 + phase) * crowdAgitation * 0.058 * lift;
  // Some lean on the rail or turn to a neighbour instead of facing the ball.
  float turn = (fract(crowdStyle.x * 7.31 + crowdStyle.y * 3.7) - 0.5) * 0.9 * step(-0.31, position.y);
  mat2 aside = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
  transformed.xz = aside * transformed.xz;
  crowdNormal.xz = aside * crowdNormal.xz;
  // Friends rise in bays of a few seats; the visitors and the home end stand
  // all match long, and the rest get up one after another when it matters.
  float bay = fract(sin(dot(floor(vec2(seat.x + seat.z, seat.y) * vec2(0.22, 0.69)), vec2(12.99, 78.23))) * 43758.5);
  float ultra = step(${(BOWL_FRONT.x - 0.75).toFixed(2)}, seat.x) * step(abs(seat.z), 26.0);
  // Whoever holds up the letters of the mosaic stands, or a bay would sink.
  float keen = max(crowdVisitor * 0.92, ultra * (seat.y < standBalcony.y ? 1.0 : 0.92));
  // The two rows under the balcony have no room for anyone on his feet.
  float headroom = step(1.0, abs(standBalcony.y - seat.y));
  // Less motion, by the player's choice: whoever stands stays up, nobody rises.
  float upright = headroom * max(step(bay, max(0.14, keen)),
    smoothstep(0.12, 0.4, step(0.5, crowdOla.z) * (crowdCheer + crowdCrest) - 0.3 * crowdStyle.x));
  // Feet stay on the tread; a seated thigh reaches forward before it drops.
  transformed.y += mix(-0.14, 0.25, upright) * (crowdLimb.y > 0.5 ? 1.0 : smoothstep(-0.8, -0.25, position.y));
  transformed.z += (1.0 - upright) * 0.2 * (1.0 - smoothstep(-0.5, -0.3, position.y)) * step(position.y, -0.24);
  // Nobody sits on the exact middle of a chair, nor perfectly straight.
  transformed.x += (fract(crowdStyle.x * 13.7) - 0.5) * 0.18 + (fract(crowdStyle.x * 5.3) - 0.5) * 0.1 * lift;
  transformed.z += fract(crowdStyle.y * 9.1) * 0.14;
  float song = step(0.5, keen) * upright * crowdOla.z;
  transformed.x += sin(crowdTime * 2.2 + seat.y * 0.35) * 0.1 * lift * song;
  transformed.y += abs(sin(crowdTime * 4.4 + bay * 6.28)) * 0.06 * song;
  // The ola already made them stand: only the leap is left of its lift.
  transformed.y += (crowdLift() - 0.3 * crowdCrest) * headroom;
} else if (dot(mat3(instanceMatrix) * normal, cameraPosition - (instanceMatrix * vec4(position, 1.0)).xyz) < 0.0) {
  // The close shell is one sheet seen from both sides: light the side in view.
  crowdNormal = -normal;
}
// Neighbours and the row in front hide the light from laps, legs and pans. A
// lens far away looks over those gaps, and black ones turned the stand to noise.
float crowdLow = mix(0.22, 0.42, smoothstep(25.0, 85.0, distance(seat, cameraPosition)));
vCrowdLight.rgb = crowdShine(crowdNormal, mix(crowdLow, 1.0, smoothstep(-0.8, 0.0, position.y)));
}`,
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
else if (crowdRegion < 2.5) vColor.rgb = mix(vec3(0.045, 0.055, 0.07), vec3(0.2, 0.215, 0.235), crowdStyle.x * crowdStyle.y);
else if (crowdRegion < 3.5) vColor.rgb = vCrowdHair;
else if (crowdRegion < 4.5) {
  float bands = step(0.5, fract(position.x * 14.0 + crowdStyle.y * 2.0));
  // Only about a third of the ground wears a scarf; the rest keep a collar.
  vColor.rgb = crowdStyle.y > 0.64 ? mix(crowdShirt * 0.8, vec3(0.72, 0.7, 0.66), bands) : crowdShirt * 0.7;
} else vColor.rgb *= abs(crowdChair);
// Few hands hold a lit telephone, and none for long.
float crowdPhone = fract(crowdStyle.x * 91.7 + crowdStyle.y * 37.3);
vCrowdLight = vec4(0.0, 0.0, 0.0, standSun.w * step(1.5, crowdLimb.y) * step(0.965 - 0.05 * crowdCheer, crowdPhone) * step(0.0, crowdSkin.r)
  * smoothstep(0.35, 0.9, sin(crowdTime * 0.5 + crowdPhone * 900.0)));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec4 vCrowdLight;\nvarying vec4 vCrowdAt, vCrowdKit;\nvarying vec3 vCrowdHair;",
      )
      .replace("#include <color_fragment>", CROWD_PRINT_GLSL)
      .replace(
        "#include <opaque_fragment>",
        `outgoingLight = outgoingLight * vCrowdLight.rgb + vCrowdLight.a * vec3(0.8, 0.95, 1.2);
#include <opaque_fragment>`,
      );
  };
  return material;
}
