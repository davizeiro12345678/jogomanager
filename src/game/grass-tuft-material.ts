import * as THREE from "three";
import type { PitchUniforms } from "./pitch-material";
import { turfOptics } from "./stadium-visual-calibration";
import {
  TURF_COAT,
  TURF_COMMON_GLSL,
  TURF_MATTE_DEFINES,
  TURF_MATTE_GLSL,
  TURF_SHADING_GLSL,
  TURF_SKY_GLSL,
  TURF_SPECULAR_GLSL,
  SNOW_GLSL,
  TURF_TILE_SCALE,
} from "./turf-shading";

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
  // Lit like the ground they grow from, or they would end in a ring.
  if (wet < TURF_COAT) material.defines = { ...material.defines, ...TURF_MATTE_DEFINES };
  material.customProgramCacheKey = () => `match-sward-v13:${snow}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, pitch, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `${TURF_COMMON_GLSL}
        // Everything below works in world space: the instance matrix is applied here once.
        #undef USE_INSTANCING
        attribute vec4 blade;
        uniform float uTime; uniform float uWind; uniform vec3 uBall; uniform vec2 uWindDirection;
        uniform vec3 uPlayers[22]; uniform int uPlayerCount;
        uniform vec2 swardReach; uniform float swardPixel; uniform float swardRise;
        uniform vec3 pitchPaintColor; uniform sampler2D turfTile;
        varying vec4 vLeaf; varying vec2 vGround; varying vec3 vShade;
        ${TURF_SHADING_GLSL}`,
      )
      .replace(
        "#include <beginnormal_vertex>",
        SWARD_VERTEX.replace("@SNOW@", snow ? SNOW : "").replace(
          "@BURY@",
          snow ? " * (1.0 - 0.6 * buried)" : "",
        ),
      )
      .replace("#include <begin_vertex>", "vec3 transformed = leafPosition;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        // Ambient occlusion reads depth: there every leaf is a tiny wall, and it
        // blackened them one by one. Beyond arm's length a leaf reports the
        // ground behind it; close to the lens it still hides the boot it hides.
        // It stays under the players' shadows, which lie 14 mm up, and keeps a
        // trace of its height, or leaves behind each other would flicker.
        float sink = (cameraPosition.y - 0.008) / max(cameraPosition.y - leafPosition.y, 0.01);
        vec4 behind = projectionMatrix * viewMatrix
          * vec4(cameraPosition + (leafPosition - cameraPosition) * sink, 1.0);
        gl_Position.z = mix(gl_Position.z, behind.z / behind.w * gl_Position.w,
          0.97 * smoothstep(3.5, 7.0, eyeDist));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `${TURF_COMMON_GLSL}\nvarying vec4 vLeaf; varying vec2 vGround; varying vec3 vShade;\n${TURF_SHADING_GLSL}`,
      )
      .replace("#include <lights_physical_pars_fragment>", TURF_MATTE_GLSL)
      .replace("#include <lights_fragment_maps>", TURF_SKY_GLSL)
      .replace("#include <map_fragment>", "diffuseColor.rgb = vLeaf.rgb;")
      .replace(
        "#include <normal_fragment_begin>",
        // Both faces share the upward normal of the sward; the double-sided
        // flip pointed back faces at the soil and blackened them.
        "#include <normal_fragment_begin>\n        normal *= faceDirection;",
      )
      .replace("#include <lights_physical_fragment>", TURF_SPECULAR_GLSL)
      .replace(
        "#include <opaque_fragment>",
        `outgoingLight *= vShade;
        outgoingLight += turfLamps(vGround, vec3(0.0, 1.0, 0.0), 0.0) * vLeaf.a;
        #include <opaque_fragment>`,
      );
  };
  return { material, uniforms };
}

/** Snow buries the leaf and whitens what is left of it. */
const SNOW = `float buried = turfSnow(root, pitchLineEdge(root.x, root.y), 0.0, 0.2);
    ground = mix(ground, ${SNOW_GLSL} * (1.0 - pitchFloodlight * 0.3), buried * 0.86);`;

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
  vShade = vec3(1.0);
  if (life > 0.0) {
    // One root, one light: no need to work it out again for every pixel.
    vShade = turfLightField(root);
    float chance = fract(blade.z * 7.31);
    vec3 ground = turfColour(root, vec2(pixel), 0.0);
    ground = mix(ground, vec3(0.128, 0.104, 0.052), turfTraffic * (0.10 + 0.14 * pitchPlayed)) * (1.0 - pitchWet * 0.11) * (1.0 - turfPool * 0.45);
    // The ground around the root, blurred to the width of a tuft: without it,
    // every leaf standing on a pale clump read as a speck of dirt. One on
    // average, with the very clumps of the pitch, or leaves would end in a ring.
    ground *= 0.28 + 0.80 * textureLod(turfTile, root * ${TURF_TILE_SCALE.toFixed(5)}, 2.0).r
      + 0.64 * textureLod(turfTile, turfClump(root), 1.0).r;
    @SNOW@
    float h2 = t * t;
    float tall = life * (1.0 + 0.24 * turfNoise(root * 1.7)) * (1.0 - 0.42 * turfTraffic) * (1.0 - 0.6 * turfPool)@BURY@;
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
    bend += turfLay * 0.013 * h2;
    vec2 fromBall = root - uBall.xz;
    float nearBall = (1.0 - smoothstep(0.15, 1.35, length(fromBall))) * (1.0 - smoothstep(0.25, 0.9, uBall.y));
    bend += normalize(fromBall + vec2(0.0001)) * nearBall * 0.034 * t;
    float trample = 0.0;
    for (int i = 0; i < 22; i++) {
      // Past 12 mm a pixel, the 25 mm that a boot presses down is not seen.
      if (i >= uPlayerCount || pixel > 0.012) break;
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
    float scatter = clamp(-dot(toEye.xz / eyeFlat, pitchKeyDirection.xz), 0.0, 1.0) * (1.0 - turfShade(root));
    // As bright as the ground at the root and paler at the tip, where the light
    // of a low lamp behind the leaf also comes through it.
    vec3 tone = vec3(mix(1.02, 1.30, t) * (0.92 + 0.20 * chance));
    tone += vec3(0.52, 0.46, 0.06) * scatter * t;
    // One leaf in fourteen has dried to straw.
    if (chance > 0.93) tone *= vec3(1.32, 1.12, 0.78);
    ground *= mix(vec3(1.0), tone, read);
    float chalk = 1.0 - smoothstep(-0.010, 0.014, pitchLineEdge(root.x, root.y) + (chance - 0.5) * 0.016);
    ground = mix(ground, pitchPaintColor * mix(0.62, 1.05, t), chalk * 0.94);
    vLeaf = vec4(ground, 0.9 + 0.8 * t);
    vec2 face = cellTurn * normal.xz * (normal.y < 0.0 ? -1.0 : 1.0);
    // Leaves are translucent: under a low sun an opaque face would turn black.
    float relief = 0.30 * read * clamp(pitchKeyDirection.y * 1.3, 0.12, 1.0);
    objectNormal = normalize(vec3(face.x * relief, 1.0, face.y * relief));
  }
  #ifdef USE_TANGENT
    vec3 objectTangent = vec3( tangent.xyz );
  #endif
`;
