import {
  useQualityPressure,
  useRuntimeSceneBudget,
} from "@/components/game/runtime-budget-context";
import { roofPitchShade } from "@/game/broadcast-surface";
import { createGrassBladeMaterial } from "@/game/grass-material";
import { createPitchSurfaceMaterial, pitchSurfaceUniforms } from "@/game/pitch-material";
import { resolveRuntimeSceneBudget, sceneGeometryBudget } from "@/game/runtime-scene-budget";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { SunwardEdge } from "@/game/stadium-structure";
import { underStands } from "@/game/stand-shade";
import { ktx2, needsKtx2ProceduralFallback, onKtx2Ready } from "@/game/textures/ktx2";
import { pitchTextureSelection } from "@/game/textures/pitch-texture-selection";
import { bakeTurfField } from "@/game/turf-field";
import { useResolvedVisual, useVisual } from "@/game/visual-settings";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Quality } from "../Stadium3D";
import { GrassChunks } from "./GrassChunks";
import { GrassTufts } from "./GrassTufts";
import { Puddles } from "./Puddles";
import { CornerFlags, Goal } from "./StadiumGoals";
import {
  grassAlbedo,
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
 * pressure it only draws fewer leaves. Every other WebGL2 preset reads its
 * leaves from the pitch shader alone. The few hundred it used to scatter over
 * the grass stood too far apart to be one: they looked like litter.
 */
export function Sward({
  sim,
  surface,
  snow,
}: {
  sim: SimView;
  surface: THREE.Material;
  snow: boolean;
}) {
  const { geometry, grassDensity } = useRuntimeSceneBudget();
  const density = useVisual().grassDensity;
  const wanted = geometry.detail === "ultra";
  const [planted, setPlanted] = useState(wanted);
  if (wanted && !planted) setPlanted(true);
  if (!planted && !wanted) return null;
  return (
    <GrassTufts
      sim={sim}
      surface={surface}
      snow={snow}
      amount={density * grassDensity * (geometry.grassBladesPerChunk / FULL_SWARD)}
    />
  );
}

/** Standing leaves for native WebGPU, which cannot run the sward's GLSL. */
export function GrassField({ wet }: { wet: number }) {
  const vis = useVisual();
  const pressure = useQualityPressure();
  const budget = useRuntimeSceneBudget();
  const material = useMemo(() => createGrassBladeMaterial("#46824b", wet), [wet]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <GrassChunks
      pressure={pressure}
      material={material}
      density={vis.grassDensity * budget.grassDensity}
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

/** WebGL2 draws stripes, leaves and paint by itself and loads none of these. */
function resolvePitchMaps(
  mow: MowPattern,
  quality: Quality,
  webgl2: boolean,
  albedoName: ReturnType<typeof pitchTextureSelection>["albedo"],
  roughnessName: ReturnType<typeof pitchTextureSelection>["roughness"],
) {
  if (webgl2) return { tex: null, rough: null, norm: null };
  const compressed = quality === "alta";
  const tex = albedoName
    ? (ktx2(albedoName) ??
      (needsKtx2ProceduralFallback(albedoName) ? grassAlbedo(mow) : NEUTRAL_PITCH_ALBEDO))
    : grassAlbedo(mow);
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
  return { tex, rough, norm };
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
  const compressed = quality === "alta" && !webgl2;
  const low = quality === "baixa";
  const { albedo: albedoName, roughness: roughnessName } = pitchTextureSelection(mow, compressed);
  const initialMaps = useMemo(
    () => resolvePitchMaps(mow, quality, webgl2, albedoName, roughnessName),
    [mow, quality, webgl2, albedoName, roughnessName],
  );
  const { tex, rough, norm } = initialMaps;
  const normalScale = useMemo(
    () => new THREE.Vector2(quality === "alta" ? 0.64 : 0.28, quality === "alta" ? 0.64 : 0.28),
    [quality],
  );
  const wear = useMemo(() => (webgl2 || low ? null : pitchWearTexture()), [webgl2, low]);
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
  const markings = useMemo(() => (webgl2 ? null : pitchLinesTexture()), [webgl2]);
  useEffect(() => retainPitchLinesTexture(markings), [markings]);
  const [lx, ly, lz] = lightVector;
  // The low preset draws neither the stands' shade nor what they shade.
  const shaded = low ? 0 : shadeStrength;
  const dynamicParams = useRef({
    wearOpacity,
    shaded,
    lx,
    ly,
    lz,
    sunEdge,
    floodlightGlow,
    goalColor,
  });
  dynamicParams.current = {
    wearOpacity,
    shaded,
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
      normal: norm,
      normalScale,
      wearOpacity: p.wearOpacity,
      tint,
      wet,
      snow,
      high: quality === "alta",
      floodlightGlow: p.floodlightGlow,
      ...(p.goalColor ? { goalColor: p.goalColor } : {}),
      ...(webgl2
        ? {
            broadcastSurface: {
              mow,
              lean: low,
              tile: NEUTRAL_TURF_TILE,
              fieldHalf: [FIELD_X + 5, FIELD_Z + 5] as const,
              light: [p.lx, p.ly, p.lz] as const,
              shade: roofPitchShade([p.lx, p.ly, p.lz], p.sunEdge, p.shaded),
            },
          }
        : {}),
    });
  }, [tex, rough, norm, normalScale, tint, wet, snow, quality, low, webgl2, mow]);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  // Before the first frame: a pitch without its field has no stripes.
  useLayoutEffect(() => {
    if (!webgl2 || !low) return undefined;
    let field = bakeTurfField(gl, surface, snow);
    // One drawn while the graphics context was lost came out blank.
    const redraw = () => {
      field.dispose();
      field = bakeTurfField(gl, surface, snow);
      invalidate();
    };
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextrestored", redraw);
    return () => {
      canvas.removeEventListener("webglcontextrestored", redraw);
      field.dispose();
    };
  }, [gl, invalidate, surface, webgl2, low, snow]);
  useEffect(() => {
    if (!webgl2) return undefined;
    const uniforms = pitchSurfaceUniforms(surface);
    return retainTurfTile((tile) => {
      uniforms.turfTile.value = tile;
    });
  }, [surface, webgl2]);
  useEffect(() => {
    if (webgl2) return undefined;
    let releaseGrass = retainGrassMaps(tex, rough);
    let releaseDetail = retainTurfDetail(norm, null);
    const refresh = () => {
      const next = resolvePitchMaps(mow, quality, webgl2, albedoName, roughnessName);
      swapSurfaceSlot(surface, "map", next.tex);
      swapSurfaceSlot(surface, "roughnessMap", next.rough);
      swapSurfaceSlot(surface, "normalMap", next.norm);
      const nextReleaseGrass = retainGrassMaps(next.tex, next.rough);
      releaseGrass();
      releaseGrass = nextReleaseGrass;
      const nextReleaseDetail = retainTurfDetail(next.norm, null);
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
  }, [surface, tex, rough, norm, mow, quality, compressed, webgl2, albedoName, roughnessName]);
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
    const shade = roofPitchShade([lx, ly, lz], sunEdge, shaded);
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
  }, [surface, wearOpacity, shaded, lx, ly, lz, sunEdge, floodlightGlow, goalColor]);
  useFrame(({ clock }) => {
    const uniforms = pitchSurfaceUniforms(surface);
    uniforms.pitchTime.value = clock.elapsedTime;
    uniforms.pitchPlayed.value = THREE.MathUtils.clamp(sim.minute() / 90, 0, 1);
    uniforms.pitchGoalFlash.value = goalPulse ? THREE.MathUtils.clamp(goalPulse.current, 0, 1) : 0;
  });
  useEffect(() => () => surface.dispose(), [surface]);

  const apronGeo = useMemo(() => {
    const w = FIELD_X * 2 + 34;
    const h = FIELD_Z * 2 + 30;
    // GLSL paints the surround by its distance from the turf. Only native
    // WebGPU still needs the colours in the vertices.
    if (webgl2) return new THREE.PlaneGeometry(w, h);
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
  }, [webgl2]);
  useEffect(() => () => apronGeo.dispose(), [apronGeo]);
  const apronMat = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: !webgl2,
      roughness: 0.9 - wet * 0.28,
      color: webgl2 ? (night ? "#c9cfd4" : "#e9ecee") : night ? "#3b4c5c" : "#8f9ca8",
    });
    if (webgl2) {
      const halfFieldX = (FIELD_X + 5).toFixed(2);
      const halfFieldZ = (FIELD_Z + 5).toFixed(2);
      mat.customProgramCacheKey = () => "stadium-apron-track-v3";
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
            // About a metre of synthetic grass, then washed concrete. Both stay
            // darker than the turf: neither may pass for more pitch or frame it
            // in a pale ring.
            diffuseColor.rgb *= mix(vec3(0.040, 0.100, 0.034), vec3(0.075, 0.079, 0.083),
              smoothstep(0.92, 1.08, outside));
            // Drainage grate where the green ends: a wide one framed the pitch in black.
            float drainStrip = 1.0 - smoothstep(0.08, 0.16, abs(outside - 1.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.020, 0.024, 0.028), drainStrip * 0.7);
            // Grain prevents a flat grey slab behind the goals.
            float grain = sin(vApronXZ.x * 4.3 + sin(vApronXZ.y * 3.1)) * cos(vApronXZ.y * 4.7 - vApronXZ.x * 2.3);
            diffuseColor.rgb *= (0.94 + grain * 0.08) * mix(1.0, 0.78, uWetApron);`,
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
      {/* Three draws solid things by the age of their material, not by distance.
          A new quality rebuilds the turf alone: from then on it came last, shaded
          again over its surround and over what lies on the grass. Keep the order
          of a fresh match: leaves (-1), turf, what the turf hides, all the rest. */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.04, 0]}
        geometry={apronGeo}
        material={apronMat}
        renderOrder={-0.25}
        receiveShadow
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={-0.5} receiveShadow>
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
      {low ? null : webgl2 ? (
        <Sward sim={sim} surface={surface} snow={snow} />
      ) : (
        <GrassField wet={wet} />
      )}
      {/* WebGL2 floods the worn turf inside the pitch shader. */}
      {!webgl2 && !low && wet > 0.52 ? <Puddles wet={wet} night={night} /> : null}
      <Goal side={1} quality={quality} sim={sim} webgl2={webgl2} />
      <Goal side={-1} quality={quality} sim={sim} webgl2={webgl2} />
      <CornerFlags sim={sim} webgl2={webgl2} />
    </group>
  );
}
