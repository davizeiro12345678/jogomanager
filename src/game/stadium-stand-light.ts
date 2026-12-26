import * as THREE from "three";
import { FLOODLIGHTS } from "@/components/game/stadium/floodlight-layout";
import { matchLighting } from "./match-lighting";
import type { TimeOfDay, Weather } from "./matchday";
import { BOWL_FRONT, bowlLayout } from "./stadium-bowl-layout";
import { stadiumRoofEdge, sunwardEdge } from "./stadium-structure";

/**
 * What the building does to the light on its own stands. The baked shadow map
 * covers the pitch only, so rows, chairs and people used to receive the same
 * sun under the roof, under the balcony and in the open.
 */
export function createStandLight() {
  return {
    /** Unit vector to the key light and, in w, 1 when the floodlights are it. */
    standSun: { value: new THREE.Vector4(0, 1, 0, 0) },
    /** Inner edge of the roof in x and z, its height, and how hard the sun is. */
    standRoof: { value: new THREE.Vector4(1e3, 1e3, 1e3, 1) },
    /** Set-back and height of the balcony edge above the lower tier. */
    standBalcony: { value: new THREE.Vector2(1e3, 1e3) },
    standWet: { value: 0 },
    /** Light on white cloth: from the lamp or sun, the open air and the pitch. */
    standKey: { value: new THREE.Color(0, 0, 0) },
    standAir: { value: new THREE.Color(0, 0, 0) },
    standPitch: { value: new THREE.Color(0, 0, 0) },
  };
}
export type StandLight = ReturnType<typeof createStandLight>;

export function aimStandLight(
  light: StandLight,
  rings: number,
  covered: boolean,
  time: TimeOfDay,
  weather: Weather = "seco",
  wet = 0,
  /** Boxed terraces are a single slope: no tier hangs over their back rows. */
  tiered = true,
  /** The low tier has no bounce light and draws no roof shade on the pitch. */
  low = false,
) {
  const { rows, lowerRows } = bowlLayout(rings);
  const balcony = tiered ? rows[lowerRows] : undefined;
  const lighting = matchLighting(time, weather, false);
  const [x, y, z] = lighting.keyPosition;
  const length = Math.hypot(x, y, z);
  light.standSun.value.set(x / length, y / length, z / length, time === "noite" ? 1 : 0);
  const cloud = weather === "chuva" || weather === "neve";
  // An open ground still stands in the way of a low sun with its rear wall.
  const open = !covered || low;
  const edge = open ? sunwardEdge(rings, false, tiered) : stadiumRoofEdge(rings);
  // Past the parapet that is drawn, or its cap would lie in its own shade.
  const past = open ? 0.75 : 0;
  light.standRoof.value.set(edge.x + past, edge.z + past, edge.y, cloud ? 0.15 : low ? 0.5 : 1);
  if (balcony) light.standBalcony.value.set(balcony.offset, balcony.y - 1.25);
  else light.standBalcony.value.set(1e3, 1e3);
  // Rain is held off by the roof the low tier draws, even if its shade is not.
  light.standWet.value = covered && low ? 0 : wet;
  const key = light.standKey.value.set(lighting.keyColor);
  // What `StadiumEnvironment` and the hemisphere give a surface that faces up.
  const reflected = new THREE.Color(lighting.sky).multiplyScalar(0.34);
  light.standAir.value
    .copy(key)
    .multiplyScalar(lighting.environmentKey * 0.7)
    .add(reflected)
    .add(reflected.set(lighting.hemiColor).multiplyScalar(lighting.hemiIntensity / Math.PI))
    .addScalar(lighting.ambientIntensity / Math.PI);
  key.multiplyScalar(lighting.keyIntensity / Math.PI);
  // Light the pitch throws back: no lamp of the scene stands in for it, and it
  // is all that the rows deep under a roof and the unlit end ever get.
  const pitch = light.standPitch.value.copy(key);
  if (weather === "neve") pitch.multiplyScalar(time === "noite" ? 0.23 : 0.41);
  else pitch.multiply(reflected.setRGB(0.125, 0.16, 0.088));
  if (low) pitch.multiplyScalar(0.5);
}

const mast = FLOODLIGHTS[3]!;
/** The four masts mirror one another, so one beam direction serves them all. */
const beam = new THREE.Vector3(...mast.target)
  .sub(new THREE.Vector3(mast.x, mast.aperture[1], mast.z))
  .normalize();
const glsl = (...values: number[]) => values.map((value) => value.toFixed(4)).join(", ");

/** `standLight(p)`: share of the key light in x and of the open sky in y. */
export const STAND_LIGHT_GLSL = `
uniform vec4 standSun, standRoof;
uniform vec2 standBalcony;
uniform float standWet;
uniform vec3 standKey, standAir, standPitch;
float standRain;
float standSky(float back, float up) { return atan(max(up, 0.03), back) * 0.3183; }
vec2 standLight(vec3 p) {
  vec2 q = abs(p.xz) - vec2(${glsl(BOWL_FRONT.x - BOWL_FRONT.radius, BOWL_FRONT.z - BOWL_FRONT.radius)});
  float back = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - ${glsl(BOWL_FRONT.radius)};
  // Slice of sky between the far horizon and the edge that hangs over this row.
  float roofBack = standRoof.x - ${glsl(BOWL_FRONT.x - 1.5)};
  // Rain drifts a couple of metres in under the roof and the balcony.
  standRain = standWet * (1.0 - smoothstep(-1.0, 2.5, back - (p.y < standBalcony.y ? min(roofBack, standBalcony.x) : roofBack)));
  float roof = standSky(back - roofBack, standRoof.z - p.y);
  float balcony = p.y < standBalcony.y ? standSky(back - standBalcony.x, standBalcony.y - p.y) : 1.0;
  float sky = min(roof, balcony);
  if (standSun.w > 0.5) {
    // Lamps aim at the pitch: the stands live on the spill at the beam's edge.
    float lamps = 0.0;
    for (int i = 0; i < 4; i++) {
      vec3 side = vec3(i < 2 ? -1.0 : 1.0, 1.0, i == 1 || i == 3 ? 1.0 : -1.0);
      vec3 ray = p * side - vec3(${glsl(mast.x, mast.aperture[1], mast.z)});
      float reach = dot(ray, ray);
      // Many lamps, haze and grass share the spill: near a mast it never blazes.
      lamps += smoothstep(0.7, 1.0, dot(ray, vec3(${glsl(...beam.toArray())})) * inversesqrt(reach)) * 3600.0 / (reach + 5200.0);
    }
    return vec2(lamps * smoothstep(0.02, 0.3, sky), 0.55 + 0.9 * sky);
  }
  // The ray to the sun has to leave above the roof edge it meets first, and
  // rows facing the sun need it to come in below their own edge.
  vec2 edge = standRoof.xy * sign(standSun.xz);
  vec2 leave = (edge - p.xz) / standSun.xz, enter = -(edge + p.xz) / standSun.xz;
  float own = max(enter.x, enter.y);
  float sun = smoothstep(-0.7, 0.7, p.y + min(leave.x, leave.y) * standSun.y - standRoof.z);
  if (own > 0.0) sun *= smoothstep(-0.7, 0.7, standRoof.z - p.y - own * standSun.y);
  vec2 wall = q.x > 0.0 && q.y > 0.0 ? normalize(q) : vec2(step(q.y, q.x), step(q.x, q.y));
  float height = atan(standSun.y, -dot(standSun.xz, wall * sign(p.xz))) * 0.3183;
  sun *= smoothstep(-0.02, 0.03, balcony - height);
  return vec2(mix(sky, sun, standRoof.w), 0.16 + 0.84 * sky);
}`;

/** Lines that dim the light already summed by a Lambert or Standard material. */
export const STAND_LIGHT_APPLY = `#include <lights_fragment_end>
reflectedLight.directDiffuse *= vStandLight.x;
reflectedLight.directSpecular *= vStandLight.x;
reflectedLight.indirectDiffuse *= vStandLight.y;`;

/**
 * Cast panels: a joint every three metres, the runoff below each edge and the
 * dark, glossy look of the rows the rain reaches. Lines widen with the pixel
 * and fade, so nothing crawls from the far side of the ground.
 */
const CONCRETE_GLSL = `#include <map_fragment>
#ifdef STAND_CONCRETE
vec3 standFace = cross(dFdx(vStand), dFdy(vStand));
standFace /= max(length(standFace), 1e-9);
float standFlat = step(0.5, abs(standFace.y));
float standAlong = abs(standFace.x) + abs(standFace.z) < 0.01 || standFlat > 0.5
  ? (abs(vStand.x) - ${glsl(BOWL_FRONT.x)} > abs(vStand.z) - ${glsl(BOWL_FRONT.z)} ? vStand.z : vStand.x)
  : dot(vStand.xz, normalize(vec2(-standFace.z, standFace.x)));
float standPixel = fwidth(standAlong);
float standJoint = 1.0 - smoothstep(0.015, 0.03 + standPixel, abs(fract(standAlong / 3.0) - 0.5) * 3.0);
diffuseColor.rgb *= 1.0 - 0.5 * standJoint * min(1.0, 0.045 / standPixel);
#ifdef USE_MAP
// Level chosen by hand: the stretched lookup would ask for every anisotropic tap.
float standRun = textureLod(map, vec2(standAlong * 0.23, vStand.y * 0.012), log2(max(standPixel * 118.0, 1.0))).g;
diffuseColor.rgb *= mix(1.0, smoothstep(0.02, 0.24, standRun), 0.55 * (1.0 - standFlat));
#endif
#endif`;

/** Concrete, rails and portals of the same stand, lit pixel by pixel. */
export function standSurface(
  material: THREE.MeshLambertMaterial,
  light: StandLight,
  concrete = false,
) {
  if (concrete) material.defines = { STAND_CONCRETE: "" };
  material.customProgramCacheKey = () => "stand-surface-v6";
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vStand;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vec4 standAt = vec4(position, 1.0);
#ifdef USE_INSTANCING
standAt = instanceMatrix * standAt;
#endif
vStand = (modelMatrix * standAt).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vStand;\n${STAND_LIGHT_GLSL}`)
      .replace("#include <map_fragment>", CONCRETE_GLSL)
      // Before the material copies the colour that rain has to darken.
      .replace(
        "#include <lights_lambert_fragment>",
        `vec2 vStandLight = standLight(vStand);
diffuseColor.rgb *= 1.0 - 0.45 * standRain;
#include <lights_lambert_fragment>`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `${STAND_LIGHT_APPLY}
reflectedLight.indirectDiffuse += standPitch * diffuseColor.rgb *
  (0.55 - 0.4 * transformNormalByInverseViewMatrix(normal, viewMatrix).y);
// Water mirrors the sky at a grazing look.
reflectedLight.indirectDiffuse += irradiance * vStandLight.y * standRain *
  0.12 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);`,
      );
  };
  return material;
}
