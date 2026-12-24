import * as THREE from "three";

export const FLAG_PATTERNS = 4;

const distance = (a: THREE.Color, b: THREE.Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

/** Second club colour of a supporters' flag. A club whose two colours are too
 * close would get a plain card again, so it falls back to white or near-black. */
export function flagAccent(cloth: string, secondary: string): THREE.Color {
  const base = new THREE.Color(cloth);
  const accent = new THREE.Color(secondary);
  if (distance(base, accent) > 0.3) return accent;
  const light = new THREE.Color("#f3f3ee");
  const dark = new THREE.Color("#15171a");
  return distance(base, light) > distance(base, dark) ? light : dark;
}

export interface FlagUniforms {
  time: { value: number };
  wind: { value: number };
}

/** Gives the flags folds that catch light and a two-colour design, without
 * textures or extra draws. The old wave moved vertices but kept the flat plane
 * normal, so every flag in the stands read as a rigid painted card. */
export function applyFlagCloth(
  shader: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string },
  uniforms: FlagUniforms,
) {
  shader.uniforms["uTime"] = uniforms.time;
  shader.uniforms["uWind"] = uniforms.wind;
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>
       uniform float uTime; uniform float uWind;
       attribute vec3 flagAccent; attribute float flagPattern;
       varying vec3 vFlagAccent; varying vec2 vFlagUv; varying float vFlagPattern; varying float vFlagFold;
       float flagLift;`,
    )
    .replace(
      "#include <beginnormal_vertex>",
      `#include <beginnormal_vertex>
       float flagWind = min(uWind, 1.0);
       float flagPhase = instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.13;
       // The hoist edge is held by the pole; folds grow toward the free edge.
       float flagFree = smoothstep(-1.2, 0.6, position.x);
       float flagAmp = (0.07 + 0.2 * flagWind) * flagFree;
       float flagA = position.x * 3.4 - uTime * 2.6 + flagPhase + position.y * 0.9;
       float flagB = position.x * 6.1 - uTime * 4.1 + flagPhase * 1.7 - position.y * 1.6;
       flagLift = flagAmp * (sin(flagA) + 0.38 * sin(flagB));
       float flagSlopeX = flagAmp * (3.4 * cos(flagA) + 2.318 * cos(flagB));
       float flagSlopeY = flagAmp * (0.9 * cos(flagA) - 0.608 * cos(flagB));
       objectNormal = normalize(vec3(-flagSlopeX, -flagSlopeY, 1.0));
       vFlagFold = 1.0 + 0.34 * clamp(flagSlopeX, -1.0, 1.0);
       vFlagAccent = flagAccent; vFlagPattern = flagPattern; vFlagUv = uv;`,
    )
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       transformed.z += flagLift;
       transformed.y -= flagFree * flagFree * (0.2 - 0.14 * flagWind);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
       varying vec3 vFlagAccent; varying vec2 vFlagUv; varying float vFlagPattern; varying float vFlagFold;
       float flagEdge(float limit, float value, float width) {
         return smoothstep(limit - width, limit + width, value);
       }`,
    )
    .replace(
      "#include <color_fragment>",
      `#include <color_fragment>
       // Screen-space width keeps each design steady at broadcast distance.
       vec2 flagCentre = (vFlagUv - 0.5) * vec2(1.6, 1.0);
       float flagStripe = vFlagUv.y * 2.5;
       float flagBand = flagCentre.x * 0.62 + flagCentre.y;
       float flagDisc = length(flagCentre);
       float flagMix = vFlagPattern < 0.5
         ? flagEdge(0.25, abs(fract(flagStripe) - 0.5), max(fwidth(flagStripe), 0.002))
         : vFlagPattern < 1.5
         ? 1.0 - flagEdge(0.17, abs(flagBand), max(fwidth(flagBand), 0.002))
         : vFlagPattern < 2.5
         ? flagEdge(0.5, vFlagUv.x, max(fwidth(vFlagUv.x), 0.002))
         : 1.0 - flagEdge(0.27, flagDisc, max(fwidth(flagDisc), 0.002));
       diffuseColor.rgb = mix(diffuseColor.rgb, vFlagAccent, flagMix) * vFlagFold;`,
    );
}
