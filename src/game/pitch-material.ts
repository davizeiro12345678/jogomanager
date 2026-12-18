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
  snow?: boolean;
  high: boolean;
  floodlightGlow?: number;
  goalColor?: string;
  /** Native WebGPU ignores GLSL onBeforeCompile; retain separate layers there. */
  mergeLayers?: boolean;
  broadcastSurface?: {
    fieldHalf: readonly [number, number];
    light?: readonly [number, number, number];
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
  };
  material.userData["pitchUniforms"] = uniforms;
  material.customProgramCacheKey = () =>
    `match-pitch-layers-v16:${Boolean(options.snow)}:${options.mergeLayers !== false}:${Boolean(wear)}:${Boolean(markings)}:${Boolean(options.microRoughness)}:${Boolean(broadcast)}`;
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
        uniform float pitchWet; uniform float pitchFloodlight;
        uniform float pitchGoalFlash; uniform vec3 pitchGoalColor;
        ${
          options.snow && broadcast
            ? `
        float snowDriftNoise(vec2 p) {
          vec2 i=floor(p), f=fract(p);
          f=f*f*(3.-2.*f);
          vec4 n=dot(i,vec2(1.,71.))+vec4(0.,1.,71.,72.);
          vec4 v=fract(sin(n)*43758.5453);
          return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
        }`
            : ""
        }
        ${
          broadcast
            ? `uniform vec2 pitchHalf; uniform vec3 pitchKeyDirection; uniform vec4 pitchShade; uniform float pitchShadeStrength;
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
        }`
            : ""
        }`,
        )
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
        ${
          broadcast
            ? `
        // Two coarse scales read as irrigation and sward variation, not a second mowing pattern.
        vec2 groundXZ = vec2(vPitchUv.x * 2.0 - 1.0, 1.0 - vPitchUv.y * 2.0) * pitchHalf;
        float grassVariation = sin(dot(groundXZ, vec2(0.092, 0.062)))
                             * sin(dot(groundXZ, vec2(-0.071, 0.195)));
        float grassMixture = sin(dot(groundXZ, vec2(0.247, 0.102)) + grassVariation * 1.25);
        vec2 viewXZ = cameraPosition.xz - groundXZ;
        float eyeHeight = max(abs(cameraPosition.y), 0.2);
        float horizontal = length(viewXZ);
        float grazing = 1.0 - eyeHeight / (eyeHeight + horizontal);
        float forwardScatter = clamp(-dot(viewXZ, pitchKeyDirection.xz) / max(horizontal, 0.2),
          0.0, 1.0);
        float viewKeyAlign = dot(viewXZ, pitchKeyDirection.xz) / max(horizontal, 0.2);
        float stripePolarity = clamp((diffuseColor.g - 0.085) * 14.0, -1.0, 1.0);
        float leafSheen = grazing * grazing * (0.30 + 0.70 * forwardScatter);
        // Warm tips glow towards low sunlight; diffuse greens stay cool on overcast/wet days.
        diffuseColor.rgb *= vec3(0.88, 0.98, 0.9) *
          (0.98 + grassVariation * 0.065 + grassMixture * 0.027);
        diffuseColor.rgb *= mix(vec3(0.96, 1.01, 0.99), vec3(1.04, 1.01, 0.95), 0.5 + 0.5 * stripePolarity);
        diffuseColor.rgb *= 1.0 + stripePolarity * viewKeyAlign * grazing * mix(0.12, 0.055, pitchWet);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.22, 1.12, 0.88),
          leafSheen * mix(0.7, 0.18, pitchWet));
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.76, 0.85, 0.86), pitchWet);
        `
            : ""
        }
        ${options.microRoughness ? "vec2 pitchFibreUv = vPitchUv * vec2(48.0, 32.0); vec2 pitchFibreFootprint = fwidth(pitchFibreUv); float pitchFibreVisibility = 1.0 - smoothstep(0.025, 0.12, max(pitchFibreFootprint.x, pitchFibreFootprint.y)); float pitchFibreSample = texture2D(pitchDetailRoughness, pitchFibreUv).g; float pitchFibre = mix(0.5, pitchFibreSample, pitchFibreVisibility); float contrastFibre = smoothstep(0.23, 0.77, pitchFibre); diffuseColor.rgb *= mix(vec3(0.88, 0.91, 0.89), vec3(1.12, 1.09, 1.11), contrastFibre);" : ""}
        ${
          broadcast
            ? `
        // Four octaves of blade clumps. Each one fades out before a cell gets
        // smaller than two pixels, so distant grass settles into a clean tone.
        float pixelMetres = max(fwidth(groundXZ.x), fwidth(groundXZ.y));
        mat2 turfTurn = mat2(0.8, 0.6, -0.6, 0.8);
        vec2 napXZ = turfTurn * groundXZ;
        float tuftVis = 1.0 - smoothstep(0.20, 0.46, pixelMetres);
        float tuftMicroVis = 1.0 - smoothstep(0.028, 0.075, pixelMetres);
        float tuftMacro = turfNoise(napXZ * 0.17 + 7.3);
        float tuftNoise = tuftVis > 0.0 ? turfNoise(napXZ * vec2(1.05, 0.72)) : 0.0;
        float tuftFine = tuftVis > 0.0
          ? turfNoise(turfTurn * napXZ * 3.1) * (1.0 - smoothstep(0.08, 0.17, pixelMetres)) : 0.0;
        float tuftMicro = tuftMicroVis > 0.0 ? turfNoise(napXZ * vec2(15.0, 9.5)) : 0.0;
        float bladeVis = 1.0 - smoothstep(0.006, 0.019, pixelMetres);
        float blades = bladeVis > 0.0 ? turfNoise(turfTurn * napXZ * vec2(62.0, 21.0)) : 0.0;
        diffuseColor.rgb *= 1.0 + tuftNoise * 0.045 * tuftVis + tuftFine * 0.07
          + tuftMicro * 0.12 * tuftMicroVis + blades * 0.17 * bladeVis + tuftMacro * 0.035;
        vec2 goalZone = vec2(max(0.,pitchHalf.x-abs(groundXZ.x)-1.),groundXZ.y*0.57);
        float traffic = (1.-smoothstep(0.4,5.6,length(goalZone)+tuftMacro*0.42))
            + 0.36*(1.-smoothstep(0.,7.5,length(groundXZ)+grassMixture));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.44,0.88,0.76),traffic*(0.62+0.25*grassMixture));
        // Nearby leaves vary between warm dry tips and cool, deeper patches.
        // The mowing pattern itself belongs to the club albedo: a second set of
        // bands painted here crossed it and left stripes of uneven width.
        float tips = clamp(0.5 + grassVariation * 0.2 + tuftMacro * 0.16 + tuftFine * 0.2, 0., 1.);
        diffuseColor.rgb *= mix(vec3(0.84,0.94,0.9),vec3(1.1,1.03,0.86),tips);
        // Natural ryegrass is far less saturated than the raw mower dye.
        float turfLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        diffuseColor.rgb = mix(vec3(turfLuma) * vec3(1.06, 1.02, 0.8), diffuseColor.rgb, 0.74);
        float waterFilm=smoothstep(-0.38,0.86,0.65*grassVariation+0.36*grassMixture+0.23*tuftMacro+0.4*traffic);
        diffuseColor.rgb *= 1.-pitchWet*waterFilm*0.27;
        `
            : ""
        }
        ${
          wear
            ? `vec4 soil = texture2D(pitchWear, vPitchUv);
        // WebGL2 sRGB texture formats already decode soil/paint into linear light.
        diffuseColor.rgb = mix(diffuseColor.rgb, soil.rgb, soil.a * pitchWearOpacity);`
            : ""
        }
        ${
          options.snow
            ? broadcast
              ? `
        // Accumulation reuses the turf variation in world space. Worn goal
        // mouths, the centre and sprint marks leave the grass exposed.
        vec2 driftCoord=groundXZ*vec2(0.34,0.62)+vec2(grassMixture,grassVariation)*0.7;
        float drifts = snowDriftNoise(driftCoord) * 0.58 + snowDriftNoise(driftCoord*4.81) * 0.26
                       + mix(0.5,snowDriftNoise(driftCoord*13.37),tuftVis)*0.16;
        float frost = smoothstep(0.19,0.81,drifts + grassVariation*0.09);
        float snowCover = clamp((0.19+frost*0.59) * (1.0 - traffic*0.89),0.0,0.79);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50,0.59,0.67)*(0.91+drifts*0.12),snowCover);
        `
              : "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50,0.59,0.67),0.44);"
            : ""
        }
        ${
          markings
            ? `vec4 paint = texture2D(pitchMarkings, vPitchUv);
        float paintTuft = ${options.microRoughness ? "mix(0.84, 1.04, contrastFibre)" : "0.94 + 0.06 * sin(vPitchUv.x * 620.0) * sin(vPitchUv.y * 410.0)"};
        float paintEdge = paint.a * (1.0 - paint.a) * 4.0;
        float paintBladePoke = ${options.microRoughness ? "(1.0 - contrastFibre)" : "(0.5 - 0.5 * sin(vPitchUv.x * 940.0 + vPitchUv.y * 620.0))"};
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
          ${options.microRoughness ? "roughnessFactor *= mix(0.82, 1.0, contrastFibre);" : ""}
          ${broadcast ? "roughnessFactor = clamp(roughnessFactor + tuftNoise * 0.035 * tuftVis, 0.50, 1.0);" : ""}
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
          float roofX = smoothstep(-3.0, 3.0, groundXZ.x * pitchShade.z - pitchShade.x);
          float roofZ = smoothstep(-3.0, 3.0, groundXZ.y * pitchShade.w - pitchShade.y);
          outgoingLight *= mix(vec3(1.0), vec3(0.41, 0.56, 0.74),
            max(roofX, roofZ) * pitchShadeStrength);
          // Subtle stadium-bowl perimeter AO near the touchlines and goal lines.
          float bowlAx = smoothstep(pitchHalf.x - 6.0, pitchHalf.x, abs(groundXZ.x));
          float bowlAz = smoothstep(pitchHalf.y - 6.0, pitchHalf.y, abs(groundXZ.y));
          outgoingLight *= 1.0 - max(bowlAx, bowlAz) * 0.14;
          if (pitchFloodlight > 0.1) {
            vec2 fieldNorm = groundXZ / max(pitchHalf - vec2(4.0, 4.0), vec2(1.0));
            float centerPool = 1.0 - smoothstep(0.58, 1.16, length(fieldNorm * vec2(0.88, 1.0)));
            outgoingLight *= mix(1.0, mix(0.80, 1.11, centerPool), pitchFloodlight);
          }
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
            float wetAlpha = clamp(mix(0.32, 0.19, pitchWet) * (1.0 - stripePolarity * 0.15), 0.13, 0.38);
            float wetA2 = wetAlpha * wetAlpha;
            float wetNdv = max(wetV.y, 0.04);
            float wetFresnel = 0.04 + 0.96 * pow(1.0 - wetNdv, 5.0);
            vec2 wetGrainUv = groundXZ * 3.7;
            float wetGrainVis = 1.0 - smoothstep(0.15, 0.75, max(fwidth(wetGrainUv.x), fwidth(wetGrainUv.y)));
            vec3 wetN = normalize(vec3(
              sin(wetGrainUv.x * 1.9 + groundXZ.y * 5.3) * 0.14 * wetGrainVis + stripePolarity * 0.09,
              1.0,
              cos(wetGrainUv.y * 2.1 - groundXZ.x * 4.7) * 0.14 * wetGrainVis
            ));
            float dampFilm = clamp(
              0.30 + 0.45 * waterFilm + 0.15 * (0.5 + 0.5 * grassVariation) + ${wear ? "soil.a * pitchWearOpacity * 1.05" : "0.14 * (0.5 + 0.5 * grassMixture)"},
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
          }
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
