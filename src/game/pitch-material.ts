import type { roofPitchShade } from "./broadcast-surface";
import type { MowPattern } from "@/components/game/stadium/textures/grass";
import { turfOptics } from "./stadium-visual-calibration";
import {
  mowUniforms,
  SNOW_GLSL,
  PITCH_PAINT_GLSL,
  TURF_COMMON_GLSL,
  TURF_COAT,
  TURF_MATTE_DEFINES,
  TURF_MATTE_GLSL,
  TURF_SHADING_GLSL,
  TURF_SKY_GLSL,
  TURF_SPECULAR_GLSL,
  TURF_TILE_SCALE,
} from "./turf-shading";
import * as THREE from "three";

export type PitchSurfaceOptions = {
  /** Baked maps: only native WebGPU, which ignores GLSL, still needs them. */
  albedo?: THREE.Texture | null;
  roughness?: THREE.Texture | null;
  normal?: THREE.Texture | null;
  normalScale?: THREE.Vector2;
  /** 0..0.75: how far traffic may open the sward. */
  wearOpacity: number;
  tint: THREE.Color;
  wet: number;
  snow?: boolean;
  high: boolean;
  floodlightGlow?: number;
  goalColor?: string;
  /** Procedural sward: mowing, paint, leaves and roof shade in one pass. */
  broadcastSurface?: {
    fieldHalf: readonly [number, number];
    light?: readonly [number, number, number];
    shade: ReturnType<typeof roofPitchShade>;
    mow?: MowPattern;
    /** Leaf tone, height and tilt; neutral until the worker delivers it. */
    tile?: THREE.Texture | null;
    /** The low preset: stripes, growth and wear drawn once (`bakeTurfField`),
     * no puddles and, while dry, no highlights. */
    lean?: boolean;
  };
};

export type PitchUniforms = ReturnType<typeof pitchUniforms>;

/** The blades bind these same objects, so both programs always agree. */
export function pitchSurfaceUniforms(material: THREE.Material): PitchUniforms {
  return material.userData["pitchUniforms"] as PitchUniforms;
}

function pitchUniforms(options: PitchSurfaceOptions, wet: number) {
  const { wearOpacity } = options;
  const broadcast = options.broadcastSurface;
  const layout = mowUniforms(broadcast?.mow ?? "stripes");
  return {
    pitchWearOpacity: {
      value: THREE.MathUtils.clamp(Number.isFinite(wearOpacity) ? wearOpacity : 0, 0, 0.75),
    },
    pitchPaintColor: { value: new THREE.Color(options.snow ? "#ff9c32" : "#d7ddd2") },
    pitchWet: { value: wet },
    /** 0 at kick-off, 1 at the final whistle: boots open the sward, tread the
     * snow thin and spread the puddles as the match goes on. */
    pitchPlayed: { value: 0 },
    /** Seconds; only the rings of the raindrops in puddles read it. */
    pitchTime: { value: 0 },
    pitchFloodlight: {
      value: THREE.MathUtils.clamp(
        Number.isFinite(options.floodlightGlow) ? (options.floodlightGlow ?? 0) : 0,
        0,
        1,
      ),
    },
    pitchGoalFlash: { value: 0 },
    pitchGoalColor: { value: new THREE.Color(options.goalColor ?? "#22c55e") },
    pitchHalf: { value: new THREE.Vector2(...(broadcast?.fieldHalf ?? [1, 1])) },
    pitchKeyDirection: { value: new THREE.Vector3(...(broadcast?.light ?? [0, 1, 0])).normalize() },
    pitchShade: {
      value: broadcast
        ? new THREE.Vector4(
            broadcast.shade.edgeX,
            broadcast.shade.edgeZ,
            broadcast.shade.sideX,
            broadcast.shade.sideZ,
          )
        : new THREE.Vector4(),
    },
    pitchShadeStrength: { value: broadcast?.shade.strength ?? 0 },
    pitchShadeTurn: { value: broadcast?.shade.turn ?? 0 },
    turfTint: { value: options.tint.clone() },
    turfMow: { value: layout.mow },
    turfRings: { value: layout.rings },
    turfTile: { value: (broadcast?.tile ?? null) as THREE.Texture | null },
    turfField: { value: null as THREE.Texture | null },
  };
}

/** Soil wear, paint and turf share one opaque surface.
 * The old two transparent PBR overlays shaded the full pitch again for each
 * layer and produced depth conflicts in close views. Cached maps stay owned
 * by the texture cache; disposing this material never disposes those maps. */
export function createPitchSurfaceMaterial(options: PitchSurfaceOptions) {
  const { albedo, roughness, normal, normalScale, tint, high } = options;
  const broadcast = options.broadcastSurface;
  const lean = Boolean(broadcast?.lean);
  const wet = THREE.MathUtils.clamp(Number.isFinite(options.wet) ? options.wet : 0, 0, 1);
  const optics = turfOptics(wet);
  const parameters: THREE.MeshStandardMaterialParameters = {
    ...(albedo
      ? { map: albedo, color: tint }
      : { color: new THREE.Color("#2a5c32").multiply(tint) }),
    ...(roughness ? { roughnessMap: roughness } : {}),
    ...(normal ? { normalMap: normal, ...(normalScale ? { normalScale } : {}) } : {}),
    roughness: optics.roughness,
    metalness: 0,
    envMapIntensity: optics.environment,
  };
  // The coat reads the environment a second time for every pixel of the pitch:
  // too dear for the low preset, whose sward mirrors the lamps by itself.
  const material =
    wet > TURF_COAT && !lean
      ? new THREE.MeshPhysicalMaterial({
          ...parameters,
          clearcoat: wet * (high ? 0.22 : 0.18),
          clearcoatRoughness: 0.76 - wet * 0.32,
        })
      : new THREE.MeshStandardMaterial(parameters);
  const snow = Boolean(options.snow);
  const uniforms = pitchUniforms(options, wet);
  material.userData["pitchUniforms"] = uniforms;
  material.customProgramCacheKey = () =>
    `match-pitch-layers-v32:${snow}:${broadcast ? lean : "native"}`;
  if (!broadcast) return material;
  if (lean) material.defines = { ...material.defines, TURF_LEAN: "", TURF_WET: wet.toFixed(4) };
  // Rain needs the highlights: they are what makes the pitch look wet. The full
  // presets keep them as soon as they lay the coat above.
  if (wet < (lean ? 0.5 : TURF_COAT))
    material.defines = {
      ...material.defines,
      ...TURF_MATTE_DEFINES,
      ...(lean ? { TURF_KEEP: "1.0", TURF_GLEAM: "0.010", TURF_GRAZE: "0.0" } : {}),
    };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    compileBroadcastSurface(shader, snow);
  };
  return material;
}

type PitchShader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** Two texture reads: the leaf tile at two scales or, when lean, once beside the field. */
function compileBroadcastSurface(shader: PitchShader, snow: boolean) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `${TURF_COMMON_GLSL}\nvarying vec2 vPitchUv;`)
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvPitchUv = uv;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `${TURF_COMMON_GLSL}
        varying vec2 vPitchUv;
        uniform float pitchWearOpacity; uniform vec3 pitchPaintColor;
        uniform float pitchGoalFlash; uniform vec3 pitchGoalColor;
        uniform sampler2D turfTile;
        ${TURF_SHADING_GLSL}
        ${PITCH_PAINT_GLSL}`,
    )
    .replace("#include <lights_physical_pars_fragment>", TURF_MATTE_GLSL)
    .replace("#include <lights_fragment_maps>", TURF_SKY_GLSL)
    .replace(
      "#include <map_fragment>",
      `
        vec2 groundXZ = vec2(vPitchUv.x * 2.0 - 1.0, 1.0 - vPitchUv.y * 2.0) * pitchHalf;
        // Leaves at life size, and the same leaves turned and enlarged as the
        // clumps between them. Both are mid-grey on average: their mipmaps
        // fade them to a plain tone, so no scale can shimmer or tile.
        vec4 leaf = texture2D(turfTile, groundXZ * ${TURF_TILE_SCALE.toFixed(5)}, -0.6);
        #ifdef TURF_LEAN
          vec4 clump = vec4(0.5);
        #else
          vec4 clump = texture2D(turfTile, turfClump(groundXZ));
        #endif
        float leafTone = leaf.r * 2.0 - 1.0;
        float clumpTone = clump.r * 2.0 - 1.0;
        vec2 mowFootprint = fwidth(vec2(dot(groundXZ, turfMow.xy),
          dot(groundXZ, vec2(-turfMow.y, turfMow.x))));
        diffuseColor.rgb = turfColour(groundXZ, mowFootprint, leafTone * 0.035);
        diffuseColor.rgb *= max(0.0, 1.0 + leafTone * 0.62 + clumpTone * 0.32);
        // Roots stay cool and tips dry out first.
        diffuseColor.rgb *= mix(vec3(0.94, 0.99, 1.06), vec3(1.06, 1.01, 0.90), leaf.r);
        // Traffic opens the sward from the gaps between leaves and between
        // clumps, never as an even stain. The club decides how far, and the
        // ground staff hand over a pitch that shows little of it.
        float bareGround = min(1.0, turfTraffic * (0.22 + 1.7 * pitchWearOpacity) * (0.35 + 0.9 * pitchPlayed)
          * (1.0 - smoothstep(0.24, 0.66,
            leaf.g + clumpTone * 0.24 - turfFleck * 0.16 - (turfTraffic - 0.5) * 0.34)));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.128, 0.104, 0.052), bareGround * 0.85);
        float waterFilm = smoothstep(-0.38, 0.86,
          0.62 * turfPatch + 0.4 * clumpTone + 0.4 * turfTraffic);
        diffuseColor.rgb *= 1.0 - pitchWet * waterFilm * 0.24;
        // Tips of the leaves break the rim of a puddle; under it only drowned
        // leaves and dark soil are left.
        #ifndef TURF_LEAN
          turfPool = clamp(turfPool * 1.9 - max(0.0, leaf.g * 1.5 + clumpTone * 0.5) * (1.0 - turfPool), 0.0, 1.0);
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.46 + vec3(0.012, 0.011, 0.007),
          turfPool * 0.9);
        float lineEdge = pitchLineEdge(groundXZ.x, groundXZ.y);
        ${
          snow
            ? `
        // Leaf tips break the crust. Its rim is thin and lets the ground
        // through in blue; the grass beside it lies in its shade.
        float snowSoft = 0.13 + 0.3 * max(mowFootprint.x, mowFootprint.y);
        float snowCover = turfSnow(groundXZ, lineEdge,
          (leaf.g - 0.45) * 0.5 + clumpTone * 0.42, snowSoft);
        // Trodden ground keeps a veil of 0.40, which is no rim of anything.
        float crust = max(0.0, snowCover - 0.40) / 0.60;
        float snowRim = 4.0 * crust * (1.0 - crust);
        diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - snowRim * 0.35),
          ${SNOW_GLSL} * (1.0 - pitchFloodlight * 0.3) * (0.96 + clumpTone * 0.12 + turfPatch * 0.05 + turfFleck * 0.04) * (1.0 - snowRim * 0.14),
          snowCover * 0.94);
        `
            : ""
        }

        // Chalk sits on the leaves: tall ones reach over the rim, gaps swallow it.
        vec4 paint = vec4(pitchPaintColor,
          pitchPaint(groundXZ, dFdx(groundXZ), dFdy(groundXZ), lineEdge, leafTone * 0.012));
        float pitchPaintCoverage = paint.a * clamp(0.90 + leafTone * 0.34 - turfTraffic * 0.12, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb * (0.95 + leafTone * 0.24), pitchPaintCoverage);`,
    )
    .replace(
      "#include <roughnessmap_fragment>",
      `float roughnessFactor = clamp(roughness + (1.0 - pitchWet) * 0.06
            - (leaf.g - 0.45) * mix(0.10, 0.22, pitchWet), 0.50, 1.0);
          roughnessFactor = mix(roughnessFactor, 0.98 - pitchWet * 0.28, bareGround * 0.5);
          roughnessFactor = mix(roughnessFactor, 0.94 - pitchWet * 0.08, pitchPaintCoverage);`,
    )
    .replace(
      "#include <normal_fragment_maps>",
      `// Leaf tilt plus the roller's lean. World axes need no tangent frame here.
          vec2 leafLean = (leaf.ba - 0.5) * 1.5 + ((clump.ba - 0.5) * TURF_CLUMP_TURN) * 0.55
            - turfLay * 0.10;
          ${snow ? "leafLean *= 1.0 - snowCover * 0.6;" : ""}
          leafLean *= 1.0 - pitchPaintCoverage * 0.55;
          vec2 waterLean = leafLean * 0.12;
          if (turfPool > 0.0) {
            waterLean = mix(waterLean, pitchWet > 0.9 ? turfRipples(groundXZ * 2.6) * 0.09 : vec2(0.0), turfPool);
            leafLean = mix(leafLean, waterLean, turfPool);
          }
          normal = normalize((viewMatrix * vec4(leafLean.x, 1.0, leafLean.y, 0.0)).xyz);`,
    )
    .replace(
      "#include <lights_physical_fragment>",
      `${TURF_SPECULAR_GLSL}
          #ifdef USE_CLEARCOAT
          // A thin even film over the leaves, a mirror where water stands.
          material.clearcoat = mix(material.clearcoat * 0.25, 1.0, turfPool) * (1.0 - pitchPaintCoverage * 0.45);
          material.clearcoatRoughness = mix(0.5, 0.18, turfPool);
          clearcoatNormal = normalize(mix(clearcoatNormal, normal, turfPool));
          #endif`,
    )
    .replace(
      "#include <lights_fragment_begin>",
      `${THREE.ShaderChunk.lights_fragment_begin}
          #ifdef USE_CLEARCOAT
          // A low sun in a puddle would burn out and swallow the white ball. In
          // the shade of the stands there is no sun to mirror.
          clearcoatSpecularDirect *= (1.0 - turfShade(groundXZ)) / (1.0 + 2.0 * max(clearcoatSpecularDirect.r,
            max(clearcoatSpecularDirect.g, clearcoatSpecularDirect.b)));
          #endif`,
    )
    .replace(
      "#include <opaque_fragment>",
      `outgoingLight *= turfLightField(groundXZ);
          ${PERIMETER_LIGHT}
          #include <opaque_fragment>`,
    );
}

/** LED boards, goal flash and floodlights mirrored by a wet sward. */
const PERIMETER_LIGHT = /* glsl */ `
          if (pitchFloodlight > 0.15 || pitchGoalFlash > 0.01) {
            float ledEdge = max(
              smoothstep(pitchHalf.x - 4.0, pitchHalf.x, abs(groundXZ.x)),
              smoothstep(pitchHalf.y - 4.0, pitchHalf.y, abs(groundXZ.y))
            );
            vec3 ledSpill = mix(vec3(0.06, 0.12, 0.16), vec3(0.14, 0.10, 0.06),
              0.5 + 0.5 * sin(groundXZ.x * 0.25 + groundXZ.y * 0.25));
            outgoingLight += ledSpill * ledEdge * pitchFloodlight * (0.30 + 0.44 * pitchWet);
            if (pitchGoalFlash > 0.01) {
              float goalWave = 0.55 + 0.45 * sin(groundXZ.x * 0.34 - groundXZ.y * 0.22 + pitchGoalFlash * 18.0);
              outgoingLight += pitchGoalColor * ledEdge * pitchGoalFlash * goalWave * (0.34 + 0.54 * pitchWet);
            }
          }
          // Tips of the leaves carry the film; the gaps between them stay dark.
          outgoingLight += turfLamps(groundXZ, normalize(vec3(waterLean.x, 1.0, waterLean.y)), turfPool)
            * mix((0.84 + 0.16 * turfPatch) * (0.35 + 1.4 * leaf.g), 1.0, turfPool) * (1.0 - pitchPaintCoverage * 0.5);`;
