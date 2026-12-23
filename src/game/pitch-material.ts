import type { roofPitchShade } from "./broadcast-surface";
import type { MowPattern } from "@/components/game/stadium/textures/grass";
import { turfOptics } from "./stadium-visual-calibration";
import {
  mowUniforms,
  softenShadowFrustum,
  TURF_SHADING_GLSL,
  TURF_SHADOW_COVER_GLSL,
  TURF_TILE_SCALE,
} from "./turf-shading";
import * as THREE from "three";

export type PitchSurfaceOptions = {
  albedo: THREE.Texture | null;
  roughness: THREE.Texture | null;
  microRoughness?: THREE.Texture | null;
  normal: THREE.Texture | null;
  normalScale: THREE.Vector2;
  markings: THREE.Texture | null;
  wear: THREE.Texture | null;
  wearOpacity: number;
  tint: THREE.Color;
  wet: number;
  snow?: boolean;
  high: boolean;
  floodlightGlow?: number;
  goalColor?: string;
  /** Native WebGPU ignores GLSL onBeforeCompile; retain separate layers there. */
  mergeLayers?: boolean;
  /** Procedural sward: mowing, paint, leaves and roof shade in one pass. */
  broadcastSurface?: {
    fieldHalf: readonly [number, number];
    light?: readonly [number, number, number];
    shade: ReturnType<typeof roofPitchShade>;
    mow?: MowPattern;
    /** Paint the markings analytically, without the line atlas. */
    lines?: boolean;
    /** Leaf tone, height and tilt; neutral until the worker delivers it. */
    tile?: THREE.Texture | null;
  };
};

let whiteTexel: THREE.DataTexture | null = null;
function whiteAlbedo() {
  if (!whiteTexel) {
    whiteTexel = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    whiteTexel.needsUpdate = true;
  }
  return whiteTexel;
}

export type PitchUniforms = ReturnType<typeof pitchUniforms>;

/** The blades bind these same objects, so both programs always agree. */
export function pitchSurfaceUniforms(material: THREE.Material): PitchUniforms {
  return material.userData["pitchUniforms"] as PitchUniforms;
}

function pitchUniforms(options: PitchSurfaceOptions, wet: number, color: THREE.Color) {
  const { wear, wearOpacity, markings, albedo } = options;
  const broadcast = options.broadcastSurface;
  const layout = mowUniforms(broadcast?.mow ?? "stripes");
  return {
    pitchWear: { value: wear },
    pitchWearOpacity: {
      value: THREE.MathUtils.clamp(Number.isFinite(wearOpacity) ? wearOpacity : 0, 0, 0.75),
    },
    pitchMarkings: { value: markings },
    pitchPaintColor: { value: new THREE.Color(options.snow ? "#ff9c32" : "#d7ddd2") },
    pitchDetailRoughness: { value: options.microRoughness ?? null },
    pitchWet: { value: wet },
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
    turfAlbedo: { value: (albedo ?? whiteAlbedo()) as THREE.Texture | null },
    turfTint: { value: color },
    turfMow: { value: layout.mow },
    turfRings: { value: layout.rings },
    turfTile: { value: (broadcast?.tile ?? null) as THREE.Texture | null },
  };
}

/** Soil wear, paint and turf share one opaque, shadow-receiving surface.
 * The old two transparent PBR overlays shaded the full pitch again for each
 * layer and produced depth conflicts in close views. Cached maps stay owned
 * by the texture cache; disposing this material never disposes those maps. */
export function createPitchSurfaceMaterial(options: PitchSurfaceOptions) {
  const { albedo, roughness, normal, normalScale, markings, wear, wearOpacity, tint, high } =
    options;
  const broadcast = options.broadcastSurface;
  const wet = THREE.MathUtils.clamp(Number.isFinite(options.wet) ? options.wet : 0, 0, 1);
  const optics = turfOptics(wet);
  const parameters: THREE.MeshStandardMaterialParameters = {
    ...(albedo
      ? { map: albedo, color: tint }
      : { color: new THREE.Color("#2a5c32").multiply(tint) }),
    ...(roughness ? { roughnessMap: roughness } : {}),
    ...(normal ? { normalMap: normal, normalScale } : {}),
    roughness: optics.roughness,
    metalness: 0,
    envMapIntensity: optics.environment,
  };
  const material =
    wet > 0.45
      ? new THREE.MeshPhysicalMaterial({
          ...parameters,
          clearcoat: wet * (high ? 0.22 : 0.18),
          clearcoatRoughness: 0.76 - wet * 0.32,
        })
      : new THREE.MeshStandardMaterial(parameters);
  const uniforms = pitchUniforms(options, wet, material.color);
  material.userData["pitchUniforms"] = uniforms;
  material.customProgramCacheKey = () =>
    `match-pitch-layers-v17:${Boolean(options.snow)}:${options.mergeLayers !== false}:${Boolean(wear)}:${Boolean(markings)}:${Boolean(options.microRoughness)}:${Boolean(broadcast)}:${Boolean(broadcast?.lines)}`;
  if (options.mergeLayers === false) return material;
  if (broadcast)
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      compileBroadcastSurface(shader, {
        snow: Boolean(options.snow),
        wear: Boolean(wear),
        lines: Boolean(markings || broadcast.lines),
      });
    };
  else if (wear || markings || options.microRoughness)
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      compileFlatSurface(shader, options);
    };
  return material;
}

type PitchShader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** The low preset samples its baked maps; nothing here depends on the lens. */
function compileFlatSurface(shader: PitchShader, options: PitchSurfaceOptions) {
  const { wear, markings, microRoughness, snow } = options;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vPitchUv;")
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvPitchUv = uv;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
        varying vec2 vPitchUv; uniform sampler2D pitchWear;
        uniform float pitchWearOpacity; uniform sampler2D pitchMarkings;
        uniform vec3 pitchPaintColor; uniform sampler2D pitchDetailRoughness;
        uniform float pitchWet;`,
    )
    .replace(
      "#include <map_fragment>",
      `#include <map_fragment>
        ${microRoughness ? "vec2 pitchFibreUv = vPitchUv * vec2(48.0, 32.0); vec2 pitchFibreFootprint = fwidth(pitchFibreUv); float pitchFibreVisibility = 1.0 - smoothstep(0.025, 0.12, max(pitchFibreFootprint.x, pitchFibreFootprint.y)); float pitchFibreSample = texture2D(pitchDetailRoughness, pitchFibreUv).g; float pitchFibre = mix(0.5, pitchFibreSample, pitchFibreVisibility); float contrastFibre = smoothstep(0.23, 0.77, pitchFibre); diffuseColor.rgb *= mix(vec3(0.88, 0.91, 0.89), vec3(1.12, 1.09, 1.11), contrastFibre);" : ""}
        ${
          wear
            ? `vec4 soil = texture2D(pitchWear, vPitchUv);
        // WebGL2 sRGB texture formats already decode soil/paint into linear light.
        diffuseColor.rgb = mix(diffuseColor.rgb, soil.rgb, soil.a * pitchWearOpacity);`
            : ""
        }
        ${snow ? "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50,0.59,0.67),0.44);" : ""}
        ${
          markings
            ? `vec4 paint = texture2D(pitchMarkings, vPitchUv);
        float paintTuft = ${microRoughness ? "mix(0.84, 1.04, contrastFibre)" : "0.94 + 0.06 * sin(vPitchUv.x * 620.0) * sin(vPitchUv.y * 410.0)"};
        float paintEdge = paint.a * (1.0 - paint.a) * 4.0;
        float paintBladePoke = ${microRoughness ? "(1.0 - contrastFibre)" : "(0.5 - 0.5 * sin(vPitchUv.x * 940.0 + vPitchUv.y * 620.0))"};
        float pitchPaintCoverage = clamp(paint.a * paintTuft - paintEdge * 0.24 * paintBladePoke, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb * pitchPaintColor, pitchPaintCoverage);`
            : ""
        }`,
    )
    .replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
          // A dry sports pitch has a broad fibre response, never a varnished
          // green floor. Retain the mower map; soil only affects worn patches.
          // Grayscale patch/chunk variation must not read as glossy camouflage.
          // Leave stronger variation to real wet wear and microfibres below.
          roughnessFactor = clamp(mix(roughness, roughnessFactor, mix(0.34, 0.57, pitchWet))
            + (1.0 - pitchWet) * 0.095, 0.55, 1.0);
          ${microRoughness ? "roughnessFactor *= mix(0.82, 1.0, contrastFibre);" : ""}
          ${soilAndPaintRoughness(Boolean(wear), Boolean(markings))}`,
    )
    .replace(
      "#include <lights_physical_fragment>",
      `#include <lights_physical_fragment>
          ${wetCoat(Boolean(wear), Boolean(markings), "")}`,
    )
    .replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
          ${markings ? "normal = normalize(mix(normal, nonPerturbedNormal, pitchPaintCoverage * 0.6));" : ""}`,
    );
}

const soilAndPaintRoughness = (wear: boolean, markings: boolean) => `${
  wear
    ? "roughnessFactor = mix(roughnessFactor, 0.98 - pitchWet * 0.28, soil.a * pitchWearOpacity);"
    : ""
}
          ${markings ? "roughnessFactor = mix(roughnessFactor, 0.94 - pitchWet * 0.08, pitchPaintCoverage);" : ""}`;

const wetCoat = (wear: boolean, markings: boolean, extra: string) => `#ifdef USE_CLEARCOAT
          // Water collects in worn soil. Grass fibres retain a broad response,
          // instead of coating the whole pitch like a varnished green floor.
          // Reuse soil and paint already sampled above: no extra texture fetch.
          material.clearcoat *= ${wear ? "mix(0.28, 0.9, clamp(soil.a * pitchWearOpacity * 2.0, 0.0, 1.0))" : "0.28"};
          ${extra}
          ${markings ? "material.clearcoat *= 1.0 - pitchPaintCoverage * 0.45;" : ""}
          #endif`;

type SurfaceLayers = Readonly<{ snow: boolean; wear: boolean; lines: boolean }>;

/** Four texture reads: authored green, soil and the leaf tile at two scales. */
function compileBroadcastSurface(shader: PitchShader, { snow, wear, lines }: SurfaceLayers) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying vec2 vPitchUv;")
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvPitchUv = uv;");
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>
        varying vec2 vPitchUv; uniform sampler2D pitchWear;
        uniform float pitchWearOpacity; uniform vec3 pitchPaintColor;
        uniform float pitchGoalFlash; uniform vec3 pitchGoalColor;
        uniform sampler2D turfTile;
        ${TURF_SHADING_GLSL}`,
    )
    .replace(
      "#include <shadowmap_pars_fragment>",
      `#include <shadowmap_pars_fragment>\n${TURF_SHADOW_COVER_GLSL}`,
    )
    .replace(
      "#include <map_fragment>",
      `
        vec2 groundXZ = vec2(vPitchUv.x * 2.0 - 1.0, 1.0 - vPitchUv.y * 2.0) * pitchHalf;
        // Leaves at life size, and the same leaves turned and enlarged as the
        // clumps between them. Both are mid-grey on average: their mipmaps
        // fade them to a plain tone, so no scale can shimmer or tile.
        const mat2 clumpTurn = mat2(0.6, 0.8, -0.8, 0.6);
        vec4 leaf = texture2D(turfTile, groundXZ * ${TURF_TILE_SCALE.toFixed(5)});
        vec4 clump = texture2D(turfTile, clumpTurn * groundXZ * 0.137 + 0.31);
        float leafTone = leaf.r * 2.0 - 1.0;
        float clumpTone = clump.r * 2.0 - 1.0;
        vec2 mowFootprint = fwidth(vec2(dot(groundXZ, turfMow.xy),
          dot(groundXZ, vec2(-turfMow.y, turfMow.x))));
        diffuseColor.rgb = turfColour(groundXZ, mowFootprint, leafTone * 0.007);
        diffuseColor.rgb *= max(0.0, 1.0 + leafTone * 0.62 + clumpTone * 0.24);
        // Roots stay cool and tips dry out first.
        diffuseColor.rgb *= mix(vec3(0.94, 0.99, 1.06), vec3(1.06, 1.01, 0.90), leaf.r);
        // Traffic opens the sward from the gaps between leaves, not as a stain.
        float bareGround = turfTraffic * smoothstep(0.66, 0.24, leaf.g + clumpTone * 0.22);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.128, 0.104, 0.052), bareGround * 0.52);
        float waterFilm = smoothstep(-0.38, 0.86,
          0.62 * turfPatch + 0.4 * clumpTone + 0.4 * turfTraffic);
        diffuseColor.rgb *= 1.0 - pitchWet * waterFilm * 0.24;
        ${
          wear
            ? `vec4 soil = texture2D(pitchWear, vPitchUv);
        // WebGL2 sRGB texture formats already decode soil/paint into linear light.
        soil.a *= clamp(1.5 - leaf.g * 1.1, 0.0, 1.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, soil.rgb, clamp(soil.a * pitchWearOpacity, 0.0, 1.0));`
            : ""
        }
        ${
          snow
            ? `
        // Accumulation in world space. Worn goal mouths, the centre and sprint
        // marks leave the grass exposed, and leaf tips break the crust.
        float drifts = 0.5 + turfNoise(groundXZ * vec2(0.34, 0.62)) * 0.29
          + turfNoise(groundXZ * vec2(1.6, 2.9)) * 0.13 + clumpTone * 0.12;
        float snowCover = clamp((0.19 + smoothstep(0.19, 0.81, drifts + turfPatch * 0.09) * 0.59)
          * (1.0 - turfTraffic * 0.8) * (1.12 - leaf.g * 0.3), 0.0, 0.79);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.59, 0.67) * (0.91 + drifts * 0.12), snowCover);
        `
            : ""
        }
        ${
          lines
            ? `
        // Chalk sits on the leaves: tall ones reach over the rim, gaps swallow
        // it. The box filter keeps a line's energy when it is under a pixel.
        float lineEdge = pitchLineEdge(groundXZ.x, groundXZ.y);
        float lineWidth = max(length(vec2(dFdx(lineEdge), dFdy(lineEdge))), 0.0015);
        vec4 paint = vec4(pitchPaintColor, clamp(0.5 - (lineEdge + leafTone * 0.012) / lineWidth, 0.0, 1.0)
          * min(1.0, 0.16 / lineWidth));
        float pitchPaintCoverage = paint.a * clamp(0.90 + leafTone * 0.34 - turfTraffic * 0.12, 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb * (0.95 + leafTone * 0.24), pitchPaintCoverage);`
            : ""
        }`,
    )
    .replace(
      "#include <roughnessmap_fragment>",
      `float roughnessFactor = clamp(roughness + (1.0 - pitchWet) * 0.06
            - (leaf.g - 0.45) * mix(0.10, 0.22, pitchWet), 0.50, 1.0);
          ${soilAndPaintRoughness(wear, lines)}`,
    )
    .replace(
      "#include <normal_fragment_maps>",
      `// Leaf tilt plus the roller's lean. World axes need no tangent frame here.
          vec2 leafLean = (leaf.ba - 0.5) * 1.5 + ((clump.ba - 0.5) * clumpTurn) * 0.55
            + vec2(-turfMow.y, turfMow.x) * turfStripe * 0.07;
          ${lines ? "leafLean *= 1.0 - pitchPaintCoverage * 0.55;" : ""}
          normal = normalize((viewMatrix * vec4(leafLean.x, 1.0, leafLean.y, 0.0)).xyz);`,
    )
    .replace(
      "#include <lights_physical_fragment>",
      `#include <lights_physical_fragment>
          ${wetCoat(wear, lines, "material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.5, (1.0 - turfGrazing) * 0.75);")}`,
    )
    .replace(
      "#include <lights_fragment_begin>",
      softenShadowFrustum(THREE.ShaderChunk.lights_fragment_begin),
    )
    .replace(
      "#include <opaque_fragment>",
      `outgoingLight *= turfLightField(groundXZ, turfMapCover());
          ${perimeterLight(wear)}
          #include <opaque_fragment>`,
    );
}

/** LED boards, goal flash and floodlights mirrored by a wet sward. */
const perimeterLight = (wear: boolean) => `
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
          if (pitchWet > 0.35 && pitchFloodlight > 0.05) {
            vec3 wetV = normalize(cameraPosition - vec3(groundXZ.x, 0.0, groundXZ.y));
            // Anisotropic mowed-band modulation shifts specular tightness & grain lean per stripe.
            float wetAlpha = clamp(mix(0.32, 0.19, pitchWet) * (1.0 - turfStripe * 0.15), 0.13, 0.38);
            float wetA2 = wetAlpha * wetAlpha;
            float wetNdv = max(wetV.y, 0.04);
            float wetFresnel = 0.04 + 0.96 * pow(1.0 - wetNdv, 5.0);
            vec2 wetGrainUv = groundXZ * 3.7;
            float wetGrainVis = 1.0 - smoothstep(0.15, 0.75, max(fwidth(wetGrainUv.x), fwidth(wetGrainUv.y)));
            // Droplets, not crossed sine waves: those printed a grid of bright
            // bars inside the reflection of every floodlight.
            vec3 wetN = normalize(vec3(
              turfNoise(wetGrainUv) * 0.17 * wetGrainVis + turfStripe * 0.09,
              1.0,
              turfNoise(wetGrainUv + 37.0) * 0.17 * wetGrainVis
            ));
            float dampFilm = clamp(
              0.30 + 0.45 * waterFilm + 0.15 * (0.5 + 0.5 * turfPatch) + ${wear ? "soil.a * pitchWearOpacity * 1.05" : "0.14 * (0.5 + 0.5 * clumpTone)"},
              0.22,
              1.18
            );
            float floodSpec = 0.0;
            vec2 towerXZ = pitchHalf + vec2(15.0, 17.0);
            for (int fi = 0; fi < 4; fi++) {
              vec2 signXZ = vec2(fi < 2 ? -1.0 : 1.0, (fi == 0 || fi == 2) ? -1.0 : 1.0);
              vec3 towerPos = vec3(signXZ.x * towerXZ.x, 28.5, signXZ.y * towerXZ.y);
              vec3 wetL = normalize(towerPos - vec3(groundXZ.x, 0.0, groundXZ.y));
              vec3 wetH = normalize(wetL + wetV);
              float ndh = max(dot(wetN, wetH), 0.0);
              float denom = ndh * ndh * (wetA2 - 1.0) + 1.0;
              floodSpec += wetA2 / (3.14159265 * denom * denom);
            }
            floodSpec = min(floodSpec, 8.2) * dampFilm;
            outgoingLight += vec3(0.88, 0.95, 1.0) * floodSpec * smoothstep(0.32, 0.82, pitchWet) * wetFresnel * pitchFloodlight * 0.048;
          }`;
