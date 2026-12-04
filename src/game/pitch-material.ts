import type { roofPitchShade } from "./broadcast-surface";
import { turfOptics } from "./stadium-visual-calibration";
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
  high: boolean;
  /** Native WebGPU ignores GLSL onBeforeCompile; retain separate layers there. */
  mergeLayers?: boolean;
  broadcastSurface?: {
    fieldHalf: readonly [number, number];
    shade: ReturnType<typeof roofPitchShade>;
  };
};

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
  const uniforms = {
    pitchWear: { value: wear },
    pitchWearOpacity: {
      value: THREE.MathUtils.clamp(Number.isFinite(wearOpacity) ? wearOpacity : 0, 0, 0.75),
    },
    pitchMarkings: { value: markings },
    pitchPaintColor: { value: new THREE.Color("#d7ddd2") },
    pitchDetailRoughness: { value: options.microRoughness ?? null },
    pitchWet: { value: wet },
    pitchHalf: { value: new THREE.Vector2(...(broadcast?.fieldHalf ?? [1, 1])) },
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
  };
  material.customProgramCacheKey = () =>
    `match-pitch-layers-v9:${options.mergeLayers !== false}:${Boolean(wear)}:${Boolean(markings)}:${Boolean(options.microRoughness)}:${Boolean(broadcast)}`;
  if (options.mergeLayers !== false && (wear || markings || options.microRoughness || broadcast))
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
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
        uniform float pitchWet;
        ${broadcast ? "uniform vec2 pitchHalf; uniform vec4 pitchShade; uniform float pitchShadeStrength;" : ""}`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
        ${
          broadcast
            ? `
        // Wide, low-frequency variations survive downsampling and do not replace club mowing.
        vec2 groundXZ = vec2(vPitchUv.x * 2.0 - 1.0, 1.0 - vPitchUv.y * 2.0) * pitchHalf;
        float grassVariation = sin(groundXZ.x * 0.083 + groundXZ.y * 0.061)
                             * sin(groundXZ.y * 0.18 - groundXZ.x * 0.052);
        float eyeHeight = max(abs(cameraPosition.y), 0.2);
        float grazing = 1.0 - eyeHeight / (eyeHeight + length(cameraPosition.xz - groundXZ));
        diffuseColor.rgb *= vec3(0.84, 0.98, 0.86) * (0.97 + grassVariation * 0.075);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.12, 0.88),
          grazing * grazing * mix(0.32, 0.12, pitchWet));
        `
            : ""
        }
        ${options.microRoughness ? "vec2 pitchFibreUv = vPitchUv * vec2(48.0, 32.0); vec2 pitchFibreFootprint = fwidth(pitchFibreUv); float pitchFibreVisibility = 1.0 - smoothstep(0.025, 0.12, max(pitchFibreFootprint.x, pitchFibreFootprint.y)); float pitchFibreSample = texture2D(pitchDetailRoughness, pitchFibreUv).g; float pitchFibre = mix(0.5, pitchFibreSample, pitchFibreVisibility); diffuseColor.rgb *= mix(0.94, 1.06, pitchFibre);" : ""}
        ${
          wear
            ? `vec4 soil = texture2D(pitchWear, vPitchUv);
        // WebGL2 sRGB texture formats already decode soil/paint into linear light.
        diffuseColor.rgb = mix(diffuseColor.rgb, soil.rgb, soil.a * pitchWearOpacity);`
            : ""
        }
        ${
          markings
            ? `vec4 paint = texture2D(pitchMarkings, vPitchUv);
        float pitchPaintCoverage = paint.a;
        diffuseColor.rgb = mix(diffuseColor.rgb, paint.rgb * pitchPaintColor, pitchPaintCoverage);`
            : ""
        }`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
          // A dry sports pitch has a broad fibre response, never a varnished
          // green floor. Retain the mower map; soil only affects worn patches.
          roughnessFactor = clamp(roughnessFactor + (1.0 - pitchWet) * 0.16, 0.48, 1.0);
          ${options.microRoughness ? "roughnessFactor *= mix(0.88, 1.0, pitchFibre);" : ""}
          ${wear ? "roughnessFactor = mix(roughnessFactor, 0.98 - pitchWet * 0.28, soil.a * pitchWearOpacity);" : ""}
          ${markings ? "roughnessFactor = mix(roughnessFactor, 0.94 - pitchWet * 0.08, pitchPaintCoverage);" : ""}`,
        )
        .replace(
          "#include <lights_physical_fragment>",
          `#include <lights_physical_fragment>
          #ifdef USE_CLEARCOAT
          // Water collects in worn soil. Grass fibres retain a broad response,
          // instead of coating the whole pitch like a varnished green floor.
          // Reuse soil and paint already sampled above: no extra texture fetch.
          material.clearcoat *= ${wear ? "mix(0.28, 0.9, clamp(soil.a * pitchWearOpacity * 2.0, 0.0, 1.0))" : "0.28"};
          ${broadcast ? "material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.5, (1.0 - grazing) * 0.75);" : ""}
          ${markings ? "material.clearcoat *= 1.0 - pitchPaintCoverage * 0.45;" : ""}
          #endif`,
        )
        .replace(
          "#include <opaque_fragment>",
          `${
            broadcast
              ? `
          // Cheap soft roof shadow for the shadowless tier; no additional draw or map.
          float roofX = smoothstep(-2.0, 2.0, groundXZ.x * pitchShade.z - pitchShade.x);
          float roofZ = smoothstep(-2.0, 2.0, groundXZ.y * pitchShade.w - pitchShade.y);
          outgoingLight *= mix(vec3(1.0), vec3(0.37, 0.54, 0.73),
            max(roofX, roofZ) * pitchShadeStrength);
          `
              : ""
          }
          #include <opaque_fragment>`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
          ${markings ? "normal = normalize(mix(normal, nonPerturbedNormal, pitchPaintCoverage * 0.6));" : ""}`,
        );
    };
  return material;
}
