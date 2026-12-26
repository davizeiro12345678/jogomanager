import * as THREE from "three";
import type { MowPattern } from "@/components/game/stadium/textures/grass";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { SHADE_EDGE_GLSL, STAND_TINT } from "./stand-shade";
import { TURF_TILE_METRES } from "./turf-tile";

/**
 * Shading shared by the pitch surface and the blades that grow from it. Both
 * programs evaluate the same functions at the same world position, so a blade
 * can dissolve into the ground without a visible ring, and the mowing pattern,
 * the paint and the roof shade agree on both.
 */

/** Angle in radians, stripe width in metres, share of the crossing and ring passes. */
type MowLayout = readonly [angle: number, width: number, cross: number, rings: number];

/** Widths divide the field so a stripe ends on the halfway and goal lines. */
const MOW_LAYOUT: Record<MowPattern, MowLayout> = {
  stripes: [0, 5.25, 0, 0],
  checker: [0, 5.25, 0.42, 0],
  rings: [0, 5.25, 0, 0.72],
  diagonal: [-0.62, 5.25, 0.16, 0],
  wide: [0, 10.5, 0, 0],
  diamond: [Math.PI / 4, 4.6, 0.45, 0],
  fine: [0, 2.625, 0.42, 0],
  spiral: [0.1, 5.25, 0.18, 0.5],
  bands: [Math.PI / 2, FIELD_Z / 6, 0, 0],
};

/** xy = direction across the stripes, z = stripes per metre, w = crossing pass. */
export function mowUniforms(pattern: MowPattern): { mow: THREE.Vector4; rings: number } {
  const [angle, width, cross, rings] = MOW_LAYOUT[pattern];
  return { mow: new THREE.Vector4(Math.cos(angle), Math.sin(angle), 1 / width, cross), rings };
}

const n = (value: number) => value.toFixed(4);

/**
 * Metres from a point to the edge of the nearest painted line, negative inside
 * the paint. Scalar arithmetic only: the test evaluates this same source.
 */
export const PITCH_LINE_GLSL = /* glsl */ `
float pitchLineEdge(float px, float pz) {
  float x = abs(px);
  float z = abs(pz);
  float ox = x - ${n(FIELD_X)};
  float oz = z - ${n(FIELD_Z)};
  float outline = max(ox, oz);
  float line = abs(outline);
  if (oz < 0.0) line = min(line, x);
  line = min(line, abs(sqrt(x * x + z * z) - 9.15));
  float area = ${n(FIELD_X - 16.5)} - x;
  float small = ${n(FIELD_X - 5.5)} - x;
  float spot = x - ${n(FIELD_X - 11)};
  float arc = sqrt(spot * spot + z * z);
  if (ox < 0.0) line = min(line, min(abs(max(area, z - 20.16)), abs(max(small, z - 9.16))));
  if (area > 0.0) line = min(line, abs(arc - 9.15));
  if (outline < 0.0) line = min(line, abs(sqrt(ox * ox + oz * oz) - 1.0));
  float dots = min(sqrt(x * x + z * z), arc) - 0.13;
  return min(line - 0.06, dots);
}`;

/**
 * Share of a pixel under paint. dx and dy are the metres the pixel spans on the
 * ground. Seen low, one pixel can cover two metres of depth and a derivative of
 * the distance itself flips sign on the line: far lines came out dashed.
 * The test runs this source too, so vectors are only read by component.
 */
export const PITCH_PAINT_GLSL = /* glsl */ `
float pitchPaint(vec2 xz, vec2 dx, vec2 dy, float edge, float ragged) {
  vec2 deep = dot(dx, dx) > dot(dy, dy) ? dx : dy;
  float depth = length(deep);
  float across = abs(dx.x * dy.y - dx.y * dy.x) / max(depth, 0.0001);
  if (edge > 0.5 * (depth + across) + 0.04) return 0.0;
  // How much of that depth runs across the line. Two samples, because one
  // could straddle its middle, where the distance folds.
  float over = 25.0 * max(
    abs(pitchLineEdge(xz.x + deep.x * 0.04, xz.y + deep.y * 0.04) - edge),
    abs(pitchLineEdge(xz.x - deep.x * 0.04, xz.y - deep.y * 0.04) - edge));
  float reach = max(0.5 * (min(over, depth) + across), 0.002);
  float middle = max(edge + ragged + 0.06, 0.0);
  float paint = max(0.0, min(middle + 0.06, reach) - max(middle - 0.06, -reach)) / (2.0 * reach);
  // The eye finds a thin line more easily than its share of light says.
  return min(1.0, paint * (1.0 + min(reach, 1.0)));
}`;

/**
 * Requires `pitchUniforms` (see pitch-material) to be bound. TURF_LEAN is the
 * low preset: the same sward without its finest growth and its puddles. What
 * never changes during a match it reads from `turfField`, drawn once by
 * `bakeTurfField` with these same functions.
 */
export const TURF_SHADING_GLSL = /* glsl */ `${SHADE_EDGE_GLSL}
// The hardest pass of the roller stays inside the eight bits of a texel.
const float TURF_LAY_SPAN = 2.4;
uniform vec3 turfTint;
uniform vec4 turfMow; uniform float turfRings;
uniform vec2 pitchHalf; uniform vec3 pitchKeyDirection;
uniform vec4 pitchShade; uniform float pitchShadeStrength; uniform float pitchShadeTurn;
uniform float pitchFloodlight; uniform float pitchTime; uniform float pitchPlayed;
#ifdef TURF_LEAN
  uniform sampler2D turfField;
  // Neither changes during a match. As constants, the compiler drops the film
  // of water from a dry pitch and the puddles from every one.
  const float pitchWet = TURF_WET;
  const float turfPool = 0.0;
#else
  uniform float pitchWet;
  float turfPool;
#endif
float turfHash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// Centred value noise. Unlike products of sines it has no lattice for a
// long lens to alias into a moving grid.
float turfNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(turfHash(i), turfHash(i + vec2(1.0, 0.0)), f.x),
    mix(turfHash(i + vec2(0.0, 1.0)), turfHash(i + vec2(1.0, 1.0)), f.x), f.y) * 2.0 - 1.0;
}
${PITCH_LINE_GLSL}
// One roller pass: +1 and -1 stripes with a boundary as wide as the pixel.
// A stripe narrower than a pixel settles on 0 instead of aliasing. No two
// passes press the leaves down equally hard.
float turfPass(float s, float soft) {
  float wave = 0.5 - 2.0 * abs(fract(s * 0.5 + 0.25) - 0.5);
  return clamp(wave / max(soft, 0.0001), -1.0, 1.0) * (0.78 + 0.3 * turfHash(vec2(floor(s), 7.0)));
}
// Horizontal direction the leaves lie in, up to 1 long.
// footprint = metres one pixel spans across the stripes and along them.
vec2 turfMowing(vec2 xz, vec2 footprint, float ragged) {
  vec2 soft = (0.10 + footprint) * turfMow.z;
  vec2 lane = vec2(-turfMow.y, turfMow.x);
  vec2 lay = lane * turfPass((dot(xz, turfMow.xy) + ragged) * turfMow.z, soft.x) * (1.0 - turfMow.w - turfRings);
  if (turfMow.w > 0.0)
    lay += turfMow.xy * turfPass((dot(xz, lane) + ragged) * turfMow.z, soft.y) * turfMow.w;
  if (turfRings > 0.0)
    lay += vec2(-xz.y, xz.x) / (length(xz) + 0.01) * turfRings
      * turfPass((length(xz) + ragged) / 3.05, (0.10 + max(footprint.x, footprint.y)) / 3.05);
  return lay;
}
// Terms the caller reuses for wetness, snow and roughness.
const mat2 TURF_CLUMP_TURN = mat2(0.6, 0.8, -0.8, 0.6);
vec2 turfClump(vec2 xz) { return TURF_CLUMP_TURN * xz * 0.137 + 0.31; }
float turfPatch; float turfFleck; vec2 turfLay; float turfTraffic; float turfDrift;
// Share of the sun that the stands take away. It never enters the shadow map,
// so nothing lit by the sun may ignore it. The low preset draws none.
float turfShade(vec2 xz) {
  #ifdef TURF_LEAN
    return 0.0;
  #else
    return shadeEdge(xz * pitchShade.zw - pitchShade.xy, pitchShadeTurn) * pitchShadeStrength;
  #endif
}
// What the place decides, softened to the width of a pixel. None of it changes
// during a match, so the low preset has it drawn once (bakeTurfField).
void turfGround(vec2 xz, vec2 footprint, float ragged) {
  // Two scales of growth, turned against each other so that no lattice shows.
  // The smaller one fades before a pixel could skip over it.
  turfPatch = turfNoise(xz * 0.13 + 7.3);
  turfFleck = turfNoise(mat2(0.8, 0.6, -0.6, 0.8) * xz * 1.3)
    * (1.0 - smoothstep(0.15, 0.6, max(footprint.x, footprint.y)));
  turfLay = turfMowing(xz, footprint, ragged + turfPatch * 0.09 + turfFleck * 0.07);
  vec2 q = abs(xz);
  vec2 field = pitchHalf - 5.0;
  // Boots thin the six-yard box, the spots, the centre and the assistant's run.
  float mouth = 1.0 - smoothstep(0.6, 5.4,
    length(vec2(max(0.0, field.x - 1.4 - q.x), q.y * 0.56)) + turfPatch * 0.8);
  float spots = 1.0 - smoothstep(0.15, 0.95, length(vec2(q.x - field.x + 11.0, q.y)));
  float centre = 1.0 - smoothstep(0.4, 5.5, length(xz) + turfPatch);
  float run = 1.0 - smoothstep(0.15, 0.85, abs(q.y - field.y - 1.0));
  // Wear comes in patches a stride wide, never as an even stain.
  turfTraffic = clamp(max(max(mouth, spots * 0.44), max(centre * 0.26, run * 0.4)) * (1.0 + turfFleck * 0.7), 0.0, 1.0);
}
vec3 turfColour(vec2 xz, vec2 footprint, float ragged) {
  // The nine authored pitches average this one green, to a hundredth.
  vec3 sward = vec3(0.0375, 0.1395, 0.0278) * turfTint;
  // Heavy rain stands where boots have pressed the ground down, never on the
  // open pitch. A merely damp one keeps water in its worst spots only, and
  // melting snow at night none.
  #ifdef TURF_LEAN
    vec4 field = texture2D(turfField, xz / pitchHalf * 0.5 + 0.5);
    turfLay = (field.rg - 0.5) * TURF_LAY_SPAN;
    turfPatch = turfDrift = field.b * 2.0 - 1.0;
    turfTraffic = field.a;
    turfFleck = 0.0;
  #else
    turfGround(xz, footprint, ragged);
    // The roller presses unevenly, and such places turn over with the lens as
    // the stripe does. Not in turfGround: a stored texel has no room for it.
    turfLay *= 1.0 + 0.18 * turfFleck + 0.10 * turfPatch;
    turfPool = pitchWet < 0.5 ? 0.0 : smoothstep(0.31, 0.53,
      turfTraffic * (0.50 + 0.14 * pitchPlayed) + turfPatch * 0.26 + turfFleck * 0.13 + (pitchWet - 1.0) * 0.62);
  #endif
  // Moisture swells over some sixty metres: too slow for its sines to alias.
  float damp = turfPatch * 0.5 + sin(xz.x * 0.093 + xz.y * 0.041 + 1.7) * sin(xz.y * 0.117 - xz.x * 0.033) * 0.4;
  vec2 view = cameraPosition.xz - xz;
  float reach = max(length(view), 0.2);
  view /= reach;
  float grazing = reach / (reach + max(abs(cameraPosition.y), 0.2));
  // A leaf turns its pale upper side against the way it lies. Leaves lying
  // away from the lens and from the lamps look bright; the others show the
  // shaded gaps between them. Nothing else tells two stripes apart.
  float sheen = -dot(turfLay, view * grazing + pitchKeyDirection.xz * 0.7) * mix(1.0, 0.7, pitchWet);
  // The lean of the surface tells the stripes apart as well. Through a low lens
  // the two together looked like paint, so the strongest sheen levels off.
  sheen /= 1.0 + 0.45 * abs(sheen);
  vec3 colour = sward * vec3(1.06, 0.98, 0.60) * (1.0 + sheen * 0.125 + turfFleck * 0.065);
  // The shaded side of a leaf is a purer green than its waxy back.
  colour *= 1.0 + vec3(0.10, 0.0, 0.07) * sheen;
  // Damp ground grows a deeper, bluer green; dry ground pales to straw.
  colour *= 1.0 - vec3(0.13, 0.075, 0.03) * damp;
  // Warm tips glow towards low sunlight.
  float scatter = clamp(-dot(view, pitchKeyDirection.xz), 0.0, 1.0) * (1.0 - turfShade(xz));
  colour *= mix(vec3(1.0), vec3(1.34, 1.20, 0.78),
    grazing * grazing * (0.12 + 0.88 * scatter) * mix(0.6, 0.18, pitchWet));
  // Ryegrass is far less saturated than mower dye.
  colour = mix(vec3(dot(colour, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.08, 1.02, 0.74), colour, 0.78);
  colour *= mix(vec3(1.0), vec3(0.66, 0.76, 0.74), pitchWet);
  // Trodden grass dries to straw, more of it with every minute played.
  return colour * mix(vec3(1.0), vec3(1.15, 1.01, 0.84), turfTraffic * mix(0.42, 0.72, pitchPlayed));
}
// The middle of the pitch is trodden thin; the corners stay white.
float turfPlay(vec2 xz) {
  return 1.0 - smoothstep(0.1, 1.05, length(xz / pitchHalf * vec2(0.8, 1.0)));
}
// Snow lies in drifts of every size, and boots scatter it into smaller ones.
float turfDrifts(vec2 xz) {
  float drift = turfNoise(mat2(0.6, -0.8, 0.8, 0.6) * xz * 0.43 + 11.0);
  float steps = turfNoise(mat2(0.8, 0.6, -0.6, 0.8) * xz * 1.05 + 31.0);
  return turfPatch * 0.22 + drift * 0.24 + steps * (0.10 + 0.20 * turfPlay(xz));
}
// Share of the ground under snow, after turfColour. edge = pitchLineEdge here,
// tips = how far leaves and clumps stand out, soft = half the width of the rim.
float turfSnow(vec2 xz, float edge, float tips, float soft) {
  float play = turfPlay(xz);
  #ifdef TURF_LEAN
    // Under snow the field holds the drifts in place of the growth.
    float drifts = turfDrift;
  #else
    float drifts = turfDrifts(xz);
  #endif
  // The ground staff sweep a strip along every line.
  float swept = 1.0 - smoothstep(0.14, 0.37 + soft, edge + turfFleck * 0.09);
  float depth = 0.46 + drifts + turfFleck * 0.20 - turfTraffic * 0.7 - play * (0.34 + 0.22 * pitchPlayed) - swept;
  // Trodden ground keeps a frosted veil: bare green would compete with the
  // players. Only the swept strips are clean, for the orange paint.
  return mix(0.40 * (1.0 - swept), 1.0, smoothstep(-soft, soft, depth - tips));
}
// The four corner racks mirrored by water: still = 0 for the film over the
// leaves, 1 for a puddle. Seen low, the half vector alone draws each lamp out
// into an upright streak below it, stronger the closer the view is to grazing.
vec3 turfLamps(vec2 xz, vec3 n, float still) {
  if (pitchWet < 0.35 || pitchFloodlight < 0.05) return vec3(0.0);
  vec3 v = cameraPosition - vec3(xz.x, 0.0, xz.y);
  float away = length(v);
  v /= away;
  // Ripples too small to see spread the mirror: far puddles gleam, broad and dim.
  float a2 = mix(0.075, mix(0.003, 0.034, smoothstep(6.0, 40.0, away)), still);
  float nv = max(dot(n, v), 0.02);
  float glare = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 corner = vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0) * (pitchHalf + vec2(15.0, 17.0));
    vec3 l = vec3(corner - xz, 28.5).xzy;
    float reach = dot(l, l);
    l /= sqrt(reach);
    vec3 h = normalize(l + v);
    float nl = max(dot(n, l), 0.0);
    float nh = max(dot(n, h), 0.0);
    float d = nh * nh * (a2 - 1.0) + 1.0;
    float masked = nl * sqrt(nv * nv * (1.0 - a2) + a2) + nv * sqrt(nl * nl * (1.0 - a2) + a2);
    float slant = clamp(1.0 - dot(v, h), 0.0, 1.0), slant2 = slant * slant;
    float mirror = 0.02 + 0.98 * slant2 * slant2 * slant;
    glare += a2 / (d * d) * nl * mirror / max(masked, 0.001) * 5000.0 / (reach + 1000.0);
  }
  // A rack in a puddle levels off well below the white of the ball.
  glare = mix(min(glare * 0.03, 1.5), glare * 0.08 / (1.0 + glare * 0.25), still);
  return vec3(0.88, 0.95, 1.0) * glare * smoothstep(0.32, 0.82, pitchWet) * pitchFloodlight;
}
// Raindrops on standing water: tilt of the rings that spread in each cell.
vec2 turfRipples(vec2 p) {
  vec2 tilt = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    p = p * 1.31 + 17.3;
    vec2 cell = floor(p);
    float drop = turfHash(cell);
    float age = fract(pitchTime * (0.8 + drop * 0.5) + drop * 9.0);
    vec2 away = fract(p) - 0.5 - (vec2(turfHash(cell + 5.3), turfHash(cell + 9.1)) - 0.5) * 0.4;
    float reach = length(away) + 0.001;
    float front = reach - age * 0.42;
    tilt += away / reach * sin(clamp(front * 52.0, -6.2832, 6.2832)) * exp(-front * front * 420.0) * (1.0 - age);
  }
  return tilt;
}
// Stand shade, stadium bowl and floodlight pool.
vec3 turfLightField(vec2 xz) {
  vec3 light = mix(vec3(1.0), ${STAND_TINT}, turfShade(xz));
  vec2 bowl = smoothstep(pitchHalf - 6.0, pitchHalf, abs(xz));
  light *= 1.0 - max(bowl.x, bowl.y) * 0.14;
  float pool = 1.0 - smoothstep(0.58, 1.16,
    length(xz / max(pitchHalf - 4.0, vec2(1.0)) * vec2(0.88, 1.0)));
  return light * mix(1.0, mix(0.80, 1.11, pool), pitchFloodlight);
}`;

/**
 * Opens every program of the sward. The stands shade it by formula and athletes,
 * ball and goals through the sheet of `PitchShadows`, so it leaves out the
 * shadow map and its five reads a pixel: whatever casts only there is not seen
 * on the grass. The mesh's own `receiveShadow` would leave all that code in.
 */
export const TURF_COMMON_GLSL = "#include <common>\n#undef USE_SHADOWMAP";

export const TURF_TILE_SCALE = 1 / TURF_TILE_METRES;

/** Trodden snow in linear light. */
export const SNOW_GLSL = "vec3(0.54, 0.60, 0.665)";

/**
 * Leaves shade each other, so a dry sward has no mirror at grazing angles. The
 * standard material gave it one: the sky lay over the far pitch like varnish
 * and dyed the darker stripes orange at sunset. Water brings it back.
 */
export const TURF_SPECULAR_GLSL = /* glsl */ `#include <lights_physical_fragment>
  material.specularF90 = mix(0.25, 0.42, pitchWet);
  material.specularColorBlended *= mix(0.45, 1.0, pitchWet);`;

/**
 * TURF_MATTE: a dry sward is no mirror, yet each lamp paid for a full highlight
 * on every pixel of the pitch. This keeps what that highlight comes to: a trace
 * of the lamp's own white (TURF_GLEAM) and, for a low lens that faces the lamp,
 * a steep rise (TURF_GRAZE). turf-field.test.ts holds both against the engine.
 */
export const TURF_MATTE_GLSL = /* glsl */ `#include <lights_physical_pars_fragment>
#ifdef TURF_MATTE
  void turfDirect(const in IncidentLight lamp, const in vec3 at, const in vec3 up, const in vec3 eye,
    const in vec3 coat, const in PhysicalMaterial material, inout ReflectedLight lit) {
    float back = max(0.0, -dot(eye, lamp.direction));
    back *= back;
    back *= back;
    lit.directDiffuse += saturate(dot(up, lamp.direction)) * lamp.color
      * BRDF_Lambert(material.diffuseContribution * TURF_KEEP + TURF_GLEAM + TURF_GRAZE * back * back);
  }
  void turfIndirect(const in vec3 light, const in vec3 at, const in vec3 up, const in vec3 eye,
    const in vec3 coat, const in PhysicalMaterial material, inout ReflectedLight lit) {
    lit.indirectDiffuse += light * BRDF_Lambert(material.diffuseContribution * TURF_KEEP);
  }
  #undef RE_Direct
  #define RE_Direct turfDirect
  #undef RE_IndirectDiffuse
  #define RE_IndirectDiffuse turfIndirect
  #undef RE_IndirectSpecular
#endif`;

/** What the full presets give TURF_MATTE, on the ground and on its leaves alike. */
export const TURF_MATTE_DEFINES = {
  TURF_MATTE: "",
  /** What is left for the colour once the engine has mirrored its share. */
  TURF_KEEP: "0.96",
  TURF_GLEAM: "0.009",
  TURF_GRAZE: "0.27",
};

/** From this wetness on the full presets lay a coat of water over the pitch. */
export const TURF_COAT = 0.45;

/**
 * The engine hands a standard material the light of the sky inside the very
 * function that TURF_MATTE takes out. This gives it back, with what leaves as
 * rough as these mirrored of it. The low preset has no sky to read.
 */
export const TURF_SKY_GLSL = /* glsl */ `#include <lights_fragment_maps>
#ifdef TURF_MATTE
  irradiance += iblIrradiance;
  reflectedLight.indirectSpecular += iblIrradiance * RECIPROCAL_PI * (0.015 + 0.027 * pow2(1.0 - dotNVms));
#endif`;
