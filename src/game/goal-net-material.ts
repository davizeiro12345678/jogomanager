import type * as THREE from "three";

/** Only empty holes are cut. At 0.02 it also took the haze of the holes between
 * 40 and 50 mm a pixel, and the net stepped in brightness inside the TV zoom. */
export const NET_ALPHA_TEST = 0.002;

/** Width of a cord as a share of its cell of 12 cm: 4.9 mm. Thinner, the net gets
 * lost against the grass; thicker, it veils the boards behind the goal. */
const CORD = 0.04;
/** Least light on a cord: white nylon with the sun behind it still glows. */
const BACKLIGHT = 0.35;

/** Pixels per cell, inverted, past which the drawing steps up to larger cells. */
const FINEST = 0.27;

const NET_CORDS = /* glsl */ `
#ifdef USE_ALPHAMAP
  // Crisp cords up close; far away, their exact share of the pixel. The panels
  // carry two UV units per metre, so four cells per unit are 12 cm wide.
  vec2 mesh = vAlphaMapUv * 4.0;
  vec2 foot = max(fwidth(vAlphaMapUv) * 4.0, vec2(0.001));
  // From the stands a cell is about a pixel, and its mean is a pane of frosted
  // glass. Every second cord then stands for two, every fourth for four: the
  // same nylon in the picture, in cells that can still be seen. Each way on its
  // own, so a panel seen at a slant keeps the cords it can show.
  vec2 far = max(log2(foot / ${FINEST}), vec2(0.0));
  vec2 cell = exp2(floor(far));
  mesh /= cell;
  foot /= cell;
  vec2 hi = mesh + 0.5 * foot, lo = mesh - 0.5 * foot;
  vec2 cord = ((floor(hi) - floor(lo)) * ${CORD}
    + min(fract(hi), ${CORD}) - min(fract(lo), ${CORD})) / foot;
  hi *= 0.5;
  lo *= 0.5;
  vec2 next = ((floor(hi) - floor(lo)) * ${CORD}
    + min(fract(hi), ${CORD}) - min(fract(lo), ${CORD})) / (0.5 * foot);
  cord = mix(cord, next, fract(far));
  diffuseColor.a *= 1.0 - (1.0 - cord.x) * (1.0 - cord.y);
#endif`;

const NET_ROUND = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
  // Average light on the visible side of a round cord, whichever way the panel
  // hangs. It takes the cord as square to the lamp: the most it can receive.
  vec3 lamp = directionalLights[0].direction;
  vec3 eye = normalize(vViewPosition);
  float face = dot(eye, lamp);
  float lit = max(${BACKLIGHT}, 0.25 + face * (0.39 + 0.145 * face));
  normal = lamp * lit + normalize(eye - lamp * face + 0.0001) * sqrt(1.0 - lit * lit);
#endif`;

export function lightNetCords(material: THREE.Material) {
  material.customProgramCacheKey = () => "goal-net-cords-v4";
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <alphamap_fragment>", NET_CORDS)
      .replace("#include <normal_fragment_maps>", NET_ROUND);
  };
}
