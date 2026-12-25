import {
  useQualityPressure,
  useRuntimeSceneBudget,
} from "@/components/game/runtime-budget-context";
import { roofPitchShade } from "@/game/broadcast-surface";
import { createGrassBladeMaterial } from "@/game/grass-material";
import { updateGrassWindResponse } from "@/game/grass-wind-response";
import {
  createPitchSurfaceMaterial,
  pitchSurfaceUniforms,
  type PitchUniforms,
} from "@/game/pitch-material";
import { resolveRuntimeSceneBudget, sceneGeometryBudget } from "@/game/runtime-scene-budget";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { SunwardEdge } from "@/game/stadium-structure";
import { underStands } from "@/game/stand-shade";
import { ktx2, needsKtx2ProceduralFallback, onKtx2Ready } from "@/game/textures/ktx2";
import { pitchTextureSelection } from "@/game/textures/pitch-texture-selection";
import { useResolvedVisual, useVisual } from "@/game/visual-settings";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Quality } from "../Stadium3D";
import { GrassChunks } from "./GrassChunks";
import { GrassTufts } from "./GrassTufts";
import { Puddles } from "./Puddles";
import { presentationBall } from "./stadium-ball";
import { CornerFlags, Goal } from "./StadiumGoals";
import {
  grassAlbedo,
  grassMicroRoughness,
  grassNormal,
  grassRoughness,
  retainGrassMaps,
  type MowPattern,
} from "./textures/grass";
import { LINES_H, LINES_W, pitchLinesTexture, retainPitchLinesTexture } from "./textures/lines";
import { retainTurfDetail } from "./textures/turf-detail";
import { NEUTRAL_TURF_TILE, retainTurfTile } from "./textures/turf-tile";
import { pitchWearTexture, retainPitchWearTexture } from "./textures/wear";

/** Leaves the ultra sward plants at rest; the budget lowers it under pressure. */
const FULL_SWARD = sceneGeometryBudget("alta", 0, false).grassBladesPerChunk;

/**
 * Desktop Alta and Cinema plant the ultra sward. Once planted it stays: under
 * pressure it only draws fewer leaves, because swapping back to the chunks
 * would compile their program in the middle of a match that is already slow.
 */
export function Sward({
  sim,
  surface,
  snow,
  webgl2,
  wet,
  night,
}: {
  sim: SimView;
  surface: THREE.Material;
  snow: boolean;
  webgl2: boolean;
  wet: number;
  night: boolean;
}) {
  const { geometry, grassDensity } = useRuntimeSceneBudget();
  const density = useVisual().grassDensity;
  const wanted = webgl2 && geometry.detail === "ultra";
  const [planted, setPlanted] = useState(wanted);
  if (wanted && !planted) setPlanted(true);
  if (!webgl2 || !(planted || wanted))
    return <GrassField sim={sim} webgl2={webgl2} wet={wet} night={night} />;
  return (
    <GrassTufts
      sim={sim}
      surface={surface}
      snow={snow}
      amount={density * grassDensity * (geometry.grassBladesPerChunk / FULL_SWARD)}
    />
  );
}

function useBladeMaterial(color: string, webgl2: boolean, wet: number) {
  const data = useMemo(
    () => createGrassBladeMaterial(color, { webgl2, wet }),
    [color, webgl2, wet],
  );
  return { mat: data.material, uniforms: data.uniforms };
}

export function GrassField({
  sim,
  webgl2,
  wet,
  night = false,
}: {
  sim: SimView;
  webgl2: boolean;
  wet: number;
  night?: boolean;
}) {
  const vis = useVisual();
  const pressure = useQualityPressure();
  const budget = useRuntimeSceneBudget();
  const { mat, uniforms } = useBladeMaterial("#46824b", webgl2, wet);
  const activeRef = useRef(false);
  const density = vis.grassDensity * budget.grassDensity;
  useEffect(() => {
    uniforms.uLightTint.value.set(night ? "#dcebff" : "#fff4df");
  }, [uniforms, night]);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ camera, clock }, dt) => {
    if (!webgl2) return;
    const heightLimit = activeRef.current ? 25 : 22;
    const active = density > 0 && camera.position.y < heightLimit;
    activeRef.current = active;
    if (!active) return;
    const visualBall = presentationBall(sim);
    uniforms.uTime.value = clock.elapsedTime;
    uniforms.uBall.value.set(visualBall.x, visualBall.height, visualBall.z);
    updateGrassWindResponse(uniforms, sim.wind, dt);
  });
  return (
    <GrassChunks
      sim={sim}
      uniforms={uniforms}
      webgl2={webgl2}
      pressure={pressure}
      material={mat}
      density={density}
      capacityDensity={vis.grassDensity * resolveRuntimeSceneBudget(budget.tier).grassDensity}
      maxVisibleChunks={budget.grassChunks}
    />
  );
}

function constantPitchMap(
  bytes: [number, number, number, number],
  name: string,
  colorSpace: THREE.ColorSpace = THREE.NoColorSpace,
) {
  const texture = new THREE.DataTexture(new Uint8Array(bytes), 1, 1);
  texture.name = name;
  texture.colorSpace = colorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.needsUpdate = true;
  return texture;
}

const NEUTRAL_PITCH_ALBEDO = constantPitchMap(
  [42, 92, 50, 255],
  "pitch-neutral-albedo",
  THREE.SRGBColorSpace,
);
const NEUTRAL_PITCH_ROUGHNESS = constantPitchMap([255, 255, 255, 255], "pitch-neutral-roughness");
const FLAT_PITCH_NORMAL = constantPitchMap([128, 128, 255, 255], "pitch-neutral-normal");
const NEUTRAL_PITCH_MICRO_ROUGHNESS = constantPitchMap(
  [128, 128, 128, 255],
  "pitch-neutral-micro-roughness",
);

function resolvePitchMaps(
  mow: MowPattern,
  quality: Quality,
  compressed: boolean,
  tiled: boolean,
  albedoName: ReturnType<typeof pitchTextureSelection>["albedo"],
  roughnessName: ReturnType<typeof pitchTextureSelection>["roughness"],
) {
  const tex = albedoName
    ? (ktx2(albedoName) ??
      (needsKtx2ProceduralFallback(albedoName) ? grassAlbedo(mow) : NEUTRAL_PITCH_ALBEDO))
    : grassAlbedo(mow);
  // The procedural sward draws its own stripes, leaves and roughness.
  if (tiled) return { tex, rough: null, norm: null, microRoughness: null };
  const rough = roughnessName
    ? (ktx2(roughnessName) ??
      (needsKtx2ProceduralFallback(roughnessName) ? grassRoughness(mow) : NEUTRAL_PITCH_ROUGHNESS))
    : grassRoughness(mow);
  const norm =
    quality === "baixa"
      ? null
      : compressed
        ? (ktx2("grassDetailNormal") ??
          (needsKtx2ProceduralFallback("grassDetailNormal") ? grassNormal(mow) : FLAT_PITCH_NORMAL))
        : grassNormal(mow);
  const microRoughness = compressed
    ? (ktx2("grassDetailRough") ??
      (needsKtx2ProceduralFallback("grassDetailRough")
        ? grassMicroRoughness()
        : NEUTRAL_PITCH_MICRO_ROUGHNESS))
    : null;
  return { tex, rough, norm, microRoughness };
}

function swapSurfaceSlot(
  material: THREE.Material,
  slot: "map" | "roughnessMap" | "normalMap",
  next: THREE.Texture | null,
) {
  const target = material as THREE.MeshStandardMaterial;
  const previous = target[slot];
  if (previous === next) return;
  target[slot] = next;
  if (Boolean(previous) !== Boolean(next) || previous?.channel !== next?.channel) {
    target.needsUpdate = true;
  }
}

export function Pitch({
  quality,
  sim,
  wet,
  snow = false,
  mow,
  webgl2,
  lightVector,
  sunEdge,
  shadeStrength,
  night = false,
  floodlightGlow = night ? 1 : 0,
  goalPulse,
  goalColor,
}: {
  quality: Quality;
  sim: SimView;
  wet: number;
  snow?: boolean;
  mow: MowPattern;
  webgl2: boolean;
  lightVector: readonly [number, number, number];
  sunEdge: SunwardEdge;
  shadeStrength: number;
  night?: boolean;
  floodlightGlow?: number;
  goalPulse?: React.MutableRefObject<number>;
  goalColor?: string;
}) {
  const compressed = quality === "alta";
  // Native WebGPU ignores the GLSL sward and keeps the baked maps.
  const tiled = webgl2 && quality !== "baixa";
  const { albedo: albedoName, roughness: roughnessName } = pitchTextureSelection(mow, compressed);
  const initialMaps = useMemo(
    () => resolvePitchMaps(mow, quality, compressed, tiled, albedoName, roughnessName),
    [mow, quality, compressed, tiled, albedoName, roughnessName],
  );
  const { tex, rough, norm, microRoughness } = initialMaps;
  const normalScale = useMemo(
    () => new THREE.Vector2(quality === "alta" ? 0.64 : 0.28, quality === "alta" ? 0.64 : 0.28),
    [quality],
  );
  const wear = useMemo(() => (quality === "baixa" ? null : pitchWearTexture()), [quality]);
  useEffect(() => retainPitchWearTexture(wear), [wear]);

  // Tom e desgaste do gramado escolhidos em /visual (global ou por clube).
  const vis = useResolvedVisual(sim.home.clubId);
  const tint = useMemo(() => {
    const k = 1 - vis.grassTint * 0.35; // >1 clareia, <1 escurece
    return new THREE.Color(k, k, k);
  }, [vis.grassTint]);
  // A textura de desgaste mantém fibras e zonas de uso, mas nunca deve virar
  // uma camada de lama em uma partida seca vista da transmissão.
  const wearOpacity = 0.08 + vis.grassWear * 0.38;
  const markings = useMemo(() => (tiled ? null : pitchLinesTexture()), [tiled]);
  useEffect(() => retainPitchLinesTexture(markings), [markings]);
  const [lx, ly, lz] = lightVector;
  const dynamicParams = useRef({
    wearOpacity,
    shadeStrength,
    lx,
    ly,
    lz,
    sunEdge,
    floodlightGlow,
    goalColor,
  });
  dynamicParams.current = {
    wearOpacity,
    shadeStrength,
    lx,
    ly,
    lz,
    sunEdge,
    floodlightGlow,
    goalColor,
  };
  const surface = useMemo(() => {
    const p = dynamicParams.current;
    return createPitchSurfaceMaterial({
      albedo: tex,
      roughness: rough,
      microRoughness,
      normal: norm,
      normalScale,
      markings,
      wear,
      wearOpacity: p.wearOpacity,
      tint,
      wet,
      snow,
      high: quality === "alta",
      floodlightGlow: p.floodlightGlow,
      ...(p.goalColor ? { goalColor: p.goalColor } : {}),
      mergeLayers: webgl2,
      ...(tiled
        ? {
            broadcastSurface: {
              mow,
              lines: true,
              tile: NEUTRAL_TURF_TILE,
              fieldHalf: [FIELD_X + 5, FIELD_Z + 5] as const,
              light: [p.lx, p.ly, p.lz] as const,
              shade: roofPitchShade([p.lx, p.ly, p.lz], p.sunEdge, p.shadeStrength),
            },
          }
        : {}),
    });
  }, [
    tex,
    rough,
    microRoughness,
    norm,
    normalScale,
    markings,
    wear,
    tint,
    wet,
    snow,
    quality,
    webgl2,
    tiled,
    mow,
  ]);
  useEffect(() => {
    if (!tiled) return undefined;
    const uniforms = pitchSurfaceUniforms(surface);
    return retainTurfTile((tile) => {
      uniforms.turfTile.value = tile;
    });
  }, [surface, tiled]);
  useEffect(() => {
    let releaseGrass = retainGrassMaps(tex, rough);
    let releaseDetail = retainTurfDetail(norm, microRoughness);
    const refresh = () => {
      const next = resolvePitchMaps(mow, quality, compressed, tiled, albedoName, roughnessName);
      swapSurfaceSlot(surface, "map", next.tex);
      swapSurfaceSlot(surface, "roughnessMap", next.rough);
      swapSurfaceSlot(surface, "normalMap", next.norm);
      const uniforms: PitchUniforms = pitchSurfaceUniforms(surface);
      uniforms.pitchDetailRoughness.value = next.microRoughness;
      if (next.tex) uniforms.turfAlbedo.value = next.tex;
      const nextReleaseGrass = retainGrassMaps(next.tex, next.rough);
      releaseGrass();
      releaseGrass = nextReleaseGrass;
      const nextReleaseDetail = retainTurfDetail(next.norm, next.microRoughness);
      releaseDetail();
      releaseDetail = nextReleaseDetail;
    };
    const unsubscribe = compressed ? onKtx2Ready(refresh) : undefined;
    if (compressed) refresh();
    return () => {
      unsubscribe?.();
      releaseGrass();
      releaseDetail();
    };
  }, [
    surface,
    tex,
    rough,
    norm,
    microRoughness,
    mow,
    quality,
    compressed,
    tiled,
    albedoName,
    roughnessName,
  ]);
  useEffect(() => {
    const uniforms = surface.userData["pitchUniforms"] as
      | {
          pitchWearOpacity?: { value: number };
          pitchShadeStrength?: { value: number };
          pitchShadeTurn?: { value: number };
          pitchShade?: { value: THREE.Vector4 };
          pitchKeyDirection?: { value: THREE.Vector3 };
          pitchFloodlight?: { value: number };
        }
      | undefined;
    if (!uniforms) return;
    if (uniforms.pitchWearOpacity)
      uniforms.pitchWearOpacity.value = THREE.MathUtils.clamp(
        Number.isFinite(wearOpacity) ? wearOpacity : 0,
        0,
        0.75,
      );
    const shade = roofPitchShade([lx, ly, lz], sunEdge, shadeStrength);
    if (uniforms.pitchShadeStrength) uniforms.pitchShadeStrength.value = shade.strength;
    if (uniforms.pitchShadeTurn) uniforms.pitchShadeTurn.value = shade.turn;
    uniforms.pitchShade?.value.set(shade.edgeX, shade.edgeZ, shade.sideX, shade.sideZ);
    uniforms.pitchKeyDirection?.value.set(lx, ly, lz).normalize();
    if (uniforms.pitchFloodlight) {
      uniforms.pitchFloodlight.value = THREE.MathUtils.clamp(
        Number.isFinite(floodlightGlow) ? floodlightGlow : 0,
        0,
        1,
      );
    }
    const goalUniforms = surface.userData["pitchUniforms"] as
      { pitchGoalColor?: { value: THREE.Color } } | undefined;
    if (goalColor && goalUniforms?.pitchGoalColor) {
      goalUniforms.pitchGoalColor.value.set(goalColor);
    }
  }, [surface, wearOpacity, shadeStrength, lx, ly, lz, sunEdge, floodlightGlow, goalColor]);
  useFrame(({ clock }) => {
    const uniforms = pitchSurfaceUniforms(surface);
    uniforms.pitchTime.value = clock.elapsedTime;
    uniforms.pitchGoalFlash.value = goalPulse ? THREE.MathUtils.clamp(goalPulse.current, 0, 1) : 0;
  });
  useEffect(() => () => surface.dispose(), [surface]);

  const apronGeo = useMemo(() => {
    const w = FIELD_X * 2 + 34;
    const h = FIELD_Z * 2 + 30;
    const g = new THREE.PlaneGeometry(w, h, 16, 12);
    const pos = g.getAttribute("position");
    const colors = new Float32Array(pos.count * 3);
    const inner = new THREE.Color("#1a3c2d");
    const track = new THREE.Color("#1c2b35");
    const outer = new THREE.Color("#0b151d");
    const mixed = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const ax = Math.abs(pos.getX(i));
      const az = Math.abs(pos.getY(i));
      const rx = ax / (w * 0.5);
      const ry = az / (h * 0.5);
      const trackBand = THREE.MathUtils.smoothstep(Math.max(rx, ry), 0.72, 0.84);
      const edge = THREE.MathUtils.smoothstep(Math.max(rx, ry), 0.86, 1.0);
      mixed.copy(inner).lerp(track, trackBand).lerp(outer, edge);
      mixed.toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);
  useEffect(() => () => apronGeo.dispose(), [apronGeo]);
  const apronMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9 - wet * 0.28,
      color: night ? "#3b4c5c" : "#8f9ca8",
    });
    if (webgl2) {
      const halfFieldX = (FIELD_X + 5).toFixed(2);
      const halfFieldZ = (FIELD_Z + 5).toFixed(2);
      mat.customProgramCacheKey = () => "stadium-apron-track-v2";
      mat.onBeforeCompile = (shader) => {
        shader.uniforms["uWetApron"] = { value: wet };
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec2 vApronXZ;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvApronXZ = position.xy;");
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nvarying vec2 vApronXZ;\nuniform float uWetApron;",
          )
          .replace(
            "#include <map_fragment>",
            `#include <map_fragment>
            vec2 aPos = abs(vApronXZ);
            // Distance outside the main pitch turf carpet along X and Z.
            float dx = aPos.x - ${halfFieldX};
            float dz = aPos.y - ${halfFieldZ};
            float outside = max(dx, dz);
            // Drainage grate collar immediately surrounding the pitch turf.
            float drainStrip = (1.0 - smoothstep(0.15, 0.55, abs(outside - 0.55))) * step(-0.2, outside);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.08, 0.1), drainStrip * 0.7);
            // Subtle synthetic track & warm-up lane lines behind goals and touchlines.
            float laneA = 1.0 - smoothstep(0.05, 0.16, abs(outside - 2.35));
            float laneB = 1.0 - smoothstep(0.05, 0.16, abs(outside - 5.15));
            float endBay = smoothstep(0.0, 1.0, dx) * (1.0 - smoothstep(14.0, 17.5, aPos.y));
            float dash = step(0.45, fract(vApronXZ.y * 0.45 + vApronXZ.x * 0.45));
            float trackLines = clamp(laneA * 0.55 + laneB * 0.45 + endBay * dash * (1.0 - smoothstep(0.05, 0.16, abs(dx - 3.7))) * 0.4, 0.0, 1.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.48, 0.52), trackLines * 0.42);
            // Fine rubber/concrete grain prevents flat grey slab appearance behind goals.
            float grain = sin(vApronXZ.x * 4.3 + sin(vApronXZ.y * 3.1)) * cos(vApronXZ.y * 4.7 - vApronXZ.x * 2.3);
            float microGrain = sin(vApronXZ.x * 16.0 - vApronXZ.y * 12.0) * cos(vApronXZ.y * 15.0 + vApronXZ.x * 9.0);
            diffuseColor.rgb *= (0.91 + grain * 0.08 + microGrain * 0.03) * mix(1.0, 0.78, uWetApron);`,
          )
          .replace(
            "#include <opaque_fragment>",
            `if (uWetApron > 0.35) {
              vec3 apronV = normalize(cameraPosition - vec3(vApronXZ.x, 0.0, vApronXZ.y));
              float apronFres = pow(1.0 - max(apronV.y, 0.06), 3.6);
              float apronPuddle = 0.35 + 0.65 * smoothstep(-0.2, 0.6, sin(vApronXZ.x * 0.22) * cos(vApronXZ.y * 0.27));
              outgoingLight += vec3(0.72, 0.82, 0.94) * apronFres * apronPuddle * uWetApron * 0.085;
            }
            #include <opaque_fragment>`,
          );
      };
      underStands(mat);
    }
    return mat;
  }, [night, webgl2, wet]);
  useEffect(() => () => apronMat.dispose(), [apronMat]);

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.04, 0]}
        geometry={apronGeo}
        material={apronMat}
        receiveShadow
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[FIELD_X * 2 + 10, FIELD_Z * 2 + 10]} />
        <primitive object={surface} attach="material" />
      </mesh>
      {/* WebGPU uses standard materials; the stable WebGL2 path merges both
          layers in its opaque PBR shader without two field-sized passes. */}
      {!webgl2 && wear ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} renderOrder={1}>
          <planeGeometry args={[LINES_W, LINES_H]} />
          <meshStandardMaterial
            map={wear}
            transparent
            opacity={wearOpacity}
            roughness={0.95}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      ) : null}
      {!webgl2 && markings ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} renderOrder={2}>
          <planeGeometry args={[LINES_W, LINES_H]} />
          <meshStandardMaterial
            map={markings}
            color="#c9cec6"
            transparent
            roughness={0.92}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>
      ) : null}
      {quality !== "baixa" && (
        <Sward sim={sim} surface={surface} snow={snow} webgl2={webgl2} wet={wet} night={night} />
      )}
      {/* WebGL2 floods the worn turf inside the pitch shader. */}
      {!webgl2 && quality !== "baixa" && wet > 0.52 ? <Puddles wet={wet} night={night} /> : null}
      <Goal side={1} quality={quality} sim={sim} webgl2={webgl2} />
      <Goal side={-1} quality={quality} sim={sim} webgl2={webgl2} />
      <CornerFlags sim={sim} webgl2={webgl2} />
    </group>
  );
}

/**
 * Chuva e neve: partículas instanciadas que caem num volume em volta da
 * câmera, inclinadas pelo vento. Nada de física — só movimento contínuo com
 * recolocação ao chegar ao chão, o que mantém o custo baixíssimo.
 */
