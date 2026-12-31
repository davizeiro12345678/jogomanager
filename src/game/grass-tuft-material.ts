import * as THREE from "three";
import type { PitchUniforms } from "./pitch-material";
import { turfOptics } from "./stadium-visual-calibration";
import { softenShadowFrustum, TURF_SHADING_GLSL, TURF_SHADOW_COVER_GLSL } from "./turf-shading";

export function createSwardUniforms() {
  return {
    uTime: { value: 0 },
    uBall: { value: new THREE.Vector3(0, 10, 0) },
    uWind: { value: 1 },
    uWindDirection: { value: new THREE.Vector2(0.83, 0.55) },
    uPlayers: { value: Array.from({ length: 22 }, () => new THREE.Vector3(1000, 0, 1000)) },
    uPlayerCount: { value: 0 },
    /** Distance at which near and far leaves have vanished. */
    swardReach: { value: new THREE.Vector2(0, 0) },
    /** Metres covered by one pixel, one metre away from the lens. */
    swardPixel: { value: 0.0012 },
    /** 1 at pitch level, 0 for high cameras. */
    swardRise: { value: 1 },
  };
}

/**
 * Leaves for the WebGL2 ultra sward. Colour, mowing, paint, traffic and shade
 * come from the pitch's own uniforms and functions at the root of each leaf,
 * and detail fades with projected size, so distant leaves become the ground.
 */
export function createSwardMaterial(pitch: PitchUniforms, snow = false) {
  const uniforms = createSwardUniforms();
  const wet = pitch.pitchWet.value;
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.92 - wet * 0.2,
    metalness: 0,
    envMapIntensity: turfOptics(wet).environment,
    side: THREE.DoubleSide,
  });
  material.customProgramCacheKey = () => `match-sward-v1:${snow}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, pitch, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        // Everything below works in world space: the instance matrix is applied here once.
        #undef USE_INSTANCING
        attribute vec4 blade;
        uniform float uTime; uniform float uWind; uniform vec3 uBall; uniform vec2 uWindDirection;
        uniform vec3 uPlayers[22]; uniform int uPlayerCount;
        uniform vec2 swardReach; uniform float swardPixel; uniform float swardRise;
        uniform vec3 pitchPaintColor;
        varying vec4 vLeaf; varying vec2 vGround;
        ${TURF_SHADING_GLSL}`,
      )
      .replace("#include <beginnormal_vertex>", SWARD_VERTEX.replace("@SNOW@", snow ? SNOW : ""))
      .replace("#include <begin_vertex>", "vec3 transformed = leafPosition;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec4 vLeaf; varying vec2 vGround;\n${TURF_SHADING_GLSL}`,
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        `#include <shadowmap_pars_fragment>\n${TURF_SHADOW_COVER_GLSL}`,
      )
      .replace("#include <map_fragment>", "diffuseColor.rgb = vLeaf.rgb;")
      .replace(
        "#include <normal_fragment_begin>",
        // Both faces share the upward normal of the sward; the double-sided
        // flip pointed back faces at the soil and blackened them.
        "#include <normal_fragment_begin>\n        normal *= faceDirection;",
      )
      .replace(
        "#include <lights_fragment_begin>",
        softenShadowFrustum(THREE.ShaderChunk.lights_fragment_begin),
      )
      .replace(
        "#include <opaque_fragment>",
        `outgoingLight *= turfLightField(vGround, turfMapCover());
        outgoingLight += vec3(0.82, 0.92, 1.0) * vLeaf.a * pitchWet * (0.02 + 0.05 * pitchFloodlight);
        #include <opaque_fragment>`,
      );
  };
  return { material, uniforms };
}

const SNOW = "ground = mix(ground, vec3(0.50, 0.59, 0.67), 0.42 * (1.0 - turfTraffic * 0.8));";

const SWARD_VERTEX = /* glsl */ `
  mat2 cellTurn = mat2(instanceMatrix[0].xz, instanceMatrix[2].xz);
  vec2 root = cellTurn * blade.xy + instanceMatrix[3].xz;
  float t = uv.y;
  vec3 toEye = cameraPosition - vec3(root.x, 0.0, root.y);
  float eyeDist = max(length(toEye), 0.05);
  float eyeFlat = max(length(toEye.xz), 0.05);
  float pixel = max(eyeDist * swardPixel, 0.00001);
  float leafPixels = 0.036 * eyeFlat / (eyeDist * pixel);
  // Each leaf has its own horizon, so density thins out instead of ending.
  float horizon = mix(swardReach.x, swardReach.y, uv.x) * (0.42 + 0.58 * blade.z);
  float life = (1.0 - smoothstep(horizon * 0.78, horizon + 0.001, eyeDist)) * swardRise
    * smoothstep(0.6, 1.5, leafPixels)
    * step(abs(root.x), pitchHalf.x - 0.04) * step(abs(root.y), pitchHalf.y - 0.04);
  vec3 leafPosition = vec3(root.x, 0.0, root.y);
  vec3 objectNormal = vec3(0.0, 1.0, 0.0);
  vLeaf = vec4(0.0);
  vGround = root;
  if (life > 0.0) {
    float chance = fract(blade.z * 7.31);
    vec3 ground = turfColour(root, vec2(pixel), 0.0);
    ground = mix(ground, vec3(0.128, 0.104, 0.052), turfTraffic * 0.24) * (1.0 - pitchWet * 0.11);
    @SNOW@
    float h2 = t * t;
    float tall = life * (1.0 + 0.24 * turfNoise(root * 1.7)) * (1.0 - 0.42 * turfTraffic);
    // Shape in world axes, split into the centre line and the leaf's width.
    vec2 wide = cellTurn * (vec2(normal.z, -normal.x) / max(length(normal.xz), 0.001));
    vec2 centre = cellTurn * (position.xz - blade.xy) - wide * blade.w;
    vec2 lensSide = vec2(toEye.z, -toEye.x) / eyeFlat;
    lensSide *= dot(wide, lensSide) < 0.0 ? -1.0 : 1.0;
    wide = normalize(wide * 0.45 + lensSide * 0.55 + vec2(0.0001, 0.0));
    // A leaf never gets thinner than a pixel: it loses contrast instead.
    float halfWidth = sign(blade.w) * max(abs(blade.w), pixel * 0.55 * (1.0 - 0.6 * h2) * abs(sign(blade.w)));
    float travel = dot(root, uWindDirection);
    float gust = 0.65 + 0.25 * sin(uTime * 0.43 - travel * 0.055) + 0.10 * sin(uTime * 0.91 + root.y * 0.09);
    float sway = sin(uTime * 1.7 - travel * 0.35) + 0.35 * sin(uTime * 3.1 - travel * 0.9 + chance * 2.0);
    vec2 bend = uWindDirection * sway * gust * 0.0085 * h2 * uWind;
    // The roller lays each stripe over in its own direction.
    bend += vec2(-turfMow.y, turfMow.x) * turfStripe * 0.013 * h2;
    vec2 fromBall = root - uBall.xz;
    float nearBall = (1.0 - smoothstep(0.15, 1.35, length(fromBall))) * (1.0 - smoothstep(0.25, 0.9, uBall.y));
    bend += normalize(fromBall + vec2(0.0001)) * nearBall * 0.034 * t;
    float trample = 0.0;
    for (int i = 0; i < 22; i++) {
      if (i >= uPlayerCount) break;
      vec2 offset = root - uPlayers[i].xz;
      if (dot(offset, offset) > 0.314) continue;
      float contact = 1.0 - smoothstep(0.12, 0.56, length(offset));
      trample = max(trample, contact);
      bend += normalize(offset + vec2(0.001)) * contact * 0.033 * h2;
    }
    leafPosition.xz += centre * tall + wide * halfWidth * min(1.0, life * 2.0) + bend * life;
    leafPosition.y = max(0.0012 + 0.003 * t,
      position.y * tall - (nearBall * 0.012 + trample * 0.025) * t);
    float read = smoothstep(0.8, 4.5, leafPixels) * (1.0 - trample * 0.5);
    float scatter = clamp(-dot(toEye.xz / eyeFlat, pitchKeyDirection.xz), 0.0, 1.0);
    vec3 tone = vec3(mix(0.62, 1.24 + 0.30 * scatter, t) * (0.86 + 0.28 * chance));
    // One leaf in eight has dried to straw; tips yellow before roots.
    tone *= chance > 0.875 ? vec3(1.38, 1.10, 0.72) : mix(vec3(0.95, 1.0, 1.04), vec3(1.07, 1.02, 0.84), t);
    ground *= mix(vec3(1.0), tone, read);
    float chalk = smoothstep(0.014, -0.010, pitchLineEdge(root.x, root.y) + (chance - 0.5) * 0.016);
    ground = mix(ground, pitchPaintColor * mix(0.62, 1.05, t), chalk * 0.94);
    vLeaf = vec4(ground, h2 * read * turfGrazing);
    vec2 face = cellTurn * normal.xz * (normal.y < 0.0 ? -1.0 : 1.0);
    // Leaves are translucent: under a low sun an opaque face would turn black.
    float relief = 0.42 * read * clamp(pitchKeyDirection.y * 1.3, 0.12, 1.0);
    objectNormal = normalize(vec3(face.x * relief, 1.0, face.y * relief));
  }
  #ifdef USE_TANGENT
    vec3 objectTangent = vec3( tangent.xyz );
  #endif
`;
