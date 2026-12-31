import * as THREE from "three";
import { FIELD_X, FIELD_Z } from "./sim-rules";

const n = (value: number) => value.toFixed(1);

/** Metres per second. Wind is 0..1, so a gale leans the rain some 25 degrees. */
const FALL = { rain: [6.5, 14], snow: [1.8, 1.6] } as const;

/**
 * Precipitation around the lens in one draw: a few close drops, a middle band
 * and a far curtain, plus the splashes of the rain. The pool used to fill the
 * whole bowl evenly, which left a few thick streaks and no curtain at all.
 *
 * Each particle keeps a fixed place in the world and wraps inside a box that
 * travels ahead of the lens, so a camera cut never drags the rain along.
 */
export function createWeatherMaterial(rain: boolean) {
  const uniforms = {
    /** Metres the air has carried a drop since kickoff; w = seconds. */
    skyTravel: { value: new THREE.Vector4(0, 0, 0, 0) },
    /** Direction of the fall, one long. */
    skyFall: { value: new THREE.Vector3(0, -1, 0) },
    /** Metres covered by one pixel, one metre away from the lens. */
    skyPixel: { value: 0.001 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: rain ? { RAIN: "" } : {},
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return { material, uniforms };
}

export type WeatherUniforms = ReturnType<typeof createWeatherMaterial>["uniforms"];

/** Gusts change the speed along the wind, never its direction. Allocates nothing. */
export function advanceWeather(
  { skyTravel, skyFall }: WeatherUniforms,
  rain: boolean,
  windX: number,
  windZ: number,
  dt: number,
) {
  const [drift, fall] = rain ? FALL.rain : FALL.snow;
  const travel = skyTravel.value;
  travel.w += dt;
  const gust = drift * (1 + 0.3 * Math.sin(travel.w * 0.7) + 0.12 * Math.sin(travel.w * 1.9));
  skyFall.value.set(windX * gust, -fall, windZ * gust);
  travel.x += skyFall.value.x * dt;
  travel.y -= fall * dt;
  travel.z += skyFall.value.z * dt;
  skyFall.value.normalize();
}

const VERTEX = /* glsl */ `
attribute vec3 weatherStart; attribute vec2 weatherMotion;
uniform vec4 skyTravel; uniform vec3 skyFall; uniform float skyPixel;
varying vec2 vAt; flat varying vec3 vShape; flat varying vec4 vSky;
void main() {
  float phase = weatherMotion.y;
  float pick = fract(phase * 11.3);
  float chance = fract(phase * 37.7);
  vec3 ahead = -vec3(viewMatrix[0].z, viewMatrix[1].z, viewMatrix[2].z);
  // Half the box each shell wraps in: a tenth of the drops passes close by.
  float shell = pick < 0.1 ? 5.0 : pick < 0.45 ? 17.0 : 46.0;
  vec3 at = weatherStart / vec3(${n(FIELD_X + 26)}, 17.0, ${n(FIELD_Z + 24)}) - vec3(0.0, 1.0, 0.0);
  vec3 span = shell * vec3(1.0, 0.62, 1.0);
  vec3 centre = cameraPosition + ahead * span * 0.9;
  // Seen from the pitch every box reaches the ground. A high camera lifts the
  // small ones off it: there the drops fade before they wrap in mid-air. The
  // lens may cross that height, so the fade comes in gradually.
  centre.y = max(span.y * 0.94, min(centre.y, 34.0 - span.y));
  at = at * span + skyTravel.xyz * (0.82 + 0.18 * weatherMotion.x);
  bool splash = false;
  float life = 0.0;
  #ifdef RAIN
    splash = pick > 0.90;
    if (splash) {
      // Every splash dies in a fifth of a second and moves elsewhere.
      float beat = skyTravel.w * 5.0 + phase;
      life = fract(beat);
      shell = 13.0;
      span = vec3(shell);
      centre = vec3(cameraPosition.x + ahead.x * 12.0, 0.0, cameraPosition.z + ahead.z * 12.0);
      at = weatherStart * 0.7 + floor(beat) * vec3(12.819, 0.0, 18.423);
    }
  #endif
  vec3 off = mod(at - centre + span, span * 2.0) - span;
  vec3 rim = off / span;
  rim.xz = abs(rim.xz);
  rim.y = splash ? 0.0 : max(rim.y, -rim.y * smoothstep(1.0, 1.15, centre.y / span.y));
  at = centre + off;
  if (splash) at.y = 0.0;
  vec3 look = at - cameraPosition;
  float reach = length(look);
  // Drops fade at the border of their box, in the lens itself, below the
  // roof of the stands and, for splashes, outside the grass.
  vec2 open = abs(at.xz) - (splash ? vec2(${n(FIELD_X + 5)}, ${n(FIELD_Z + 5)}) : vec2(${n(FIELD_X + 26)}, ${n(FIELD_Z + 24)}));
  float seen = (1.0 - smoothstep(0.78, 1.0, max(rim.x, max(rim.y, rim.z))))
    * smoothstep(0.12, 0.34, reach / shell) * smoothstep(1.0, 2.2, reach)
    * (1.0 - smoothstep(0.0, 3.0, max(open.x, open.y)));
  float pixel = reach * skyPixel;
  vec3 axis = vec3(0.0, 1.0, 0.0);
  vec2 size;
  vAt = uv * 2.0 - 1.0;
  #ifdef RAIN
    float lanes = 1.0;
    if (splash) {
      size = max(vec2(0.06) * (0.6 + 0.8 * chance), vec2(pixel * 2.5));
      at.y = size.y;
      vShape = vec3(0.0, life, 0.0);
      seen *= 0.75 * (1.0 - life * life) * (1.0 - smoothstep(12.0, 24.0, reach));
    } else {
      // One quad carries several hair-thin streaks, except right at the lens:
      // single, equally long ones read as scratches on the picture.
      lanes = shell > 40.0 ? 4.0 : shell > 6.0 ? 2.0 : 1.0;
      size = shell > 40.0 ? vec2(0.95, 1.45) : lanes > 1.0 ? vec2(0.24, 0.52) : vec2(pixel * 1.6, 0.12 + 0.08 * chance);
      vShape = vec3(lanes, chance * 91.7, size.x / (pixel * lanes));
      axis = mat3(viewMatrix) * -skyFall;
      seen *= shell < 6.0 ? 0.18 : shell < 20.0 ? 0.27 : 0.19;
    }
    // Water throws light forwards: a drop between the lens and a lamp shines.
    float glow = 0.0;
    look /= max(reach, 0.001);
    // From above a streak shrinks to a speck that could pass for the ball.
    if (!splash) seen *= 0.25 + 0.75 * length(cross(look, skyFall));
    for (int i = 0; i < 4; i++) {
      vec3 lamp = vec3(i < 2 ? -${n(FIELD_X + 20)} : ${n(FIELD_X + 20)}, 28.5, i == 0 || i == 2 ? -${n(FIELD_Z + 22)} : ${n(FIELD_Z + 22)}) - at;
      float away = max(length(lamp), 0.001);
      glow += exp((dot(look, lamp / away) - 1.0) * 9.0) * 900.0 / (away * away + 500.0);
    }
    vSky = vec4(vec3(0.60, 0.70, 0.82) + vec3(0.86, 0.94, 1.0) * glow * 0.7, seen * (1.0 + min(glow, 1.6) * 1.1));
  #else
    // Flakes sway on their way down and never shrink below a pixel.
    at.xz += vec2(sin(phase + at.y * 0.9), cos(phase * 1.7 + at.y * 0.7)) * 0.22;
    size = vec2(max(0.008 + 0.010 * chance, pixel * 0.9));
    vShape = vec3(0.0);
    vSky = vec4(vec3(0.94, 0.97, 1.0), seen * 0.9);
  #endif
  vec4 eye = viewMatrix * vec4(at, 1.0);
  vec3 side = splash ? vec3(1.0, 0.0, 0.0) : cross(axis, eye.xyz);
  side /= max(length(side), 0.001);
  eye.xyz += side * vAt.x * size.x + axis * vAt.y * size.y;
  // Hidden drops collapse behind the lens and cost no pixels.
  gl_Position = seen > 0.004 && at.y > -0.5 ? projectionMatrix * eye : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt; flat varying vec3 vShape; flat varying vec4 vSky;
void main() {
  float cover;
  #ifdef RAIN
    if (vShape.x < 0.5) {
      // A ring that spreads on the leaves and one droplet thrown back up.
      float ring = length(vec2(vAt.x, (vAt.y + 0.66) * 3.0)) - vShape.y * 0.8;
      float jet = length(vec2(vAt.x * 2.4, vAt.y + 0.5 - sin(vShape.y * 3.1416)));
      cover = max(0.0, max(0.7 - smoothstep(0.0, 0.3, abs(ring)), 0.8 - smoothstep(0.0, 0.42, jet)));
    } else {
      float lane = (vAt.x * 0.5 + 0.5) * vShape.x;
      vec2 seed = fract(sin((floor(lane) + vShape.y) * vec2(12.9898, 78.233)) * 437.585);
      float aside = abs(fract(lane) - 0.5 - (vShape.x > 1.0 ? (seed.x - 0.5) * 0.8 : 0.0)) * vShape.z * 2.0;
      float along = vShape.x > 1.0 ? (vAt.y + (seed.y - 0.5) * 1.1) * (2.0 + 2.2 * fract(seed.x * 7.0)) : vAt.y;
      cover = (1.0 - smoothstep(0.2, 1.25, aside)) * (1.0 - smoothstep(0.1, 1.0, abs(along)));
    }
  #else
    cover = 1.0 - smoothstep(0.25, 1.0, length(vAt));
  #endif
  gl_FragColor = vec4(vSky.rgb, vSky.a * cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
