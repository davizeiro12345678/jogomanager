import {
  useQualityPressure,
  useRuntimeSceneBudget,
} from "@/components/game/runtime-budget-context";
import { roofPitchShade } from "@/game/broadcast-surface";
import { createGrassBladeMaterial } from "@/game/grass-material";
import { updateGrassWindResponse } from "@/game/grass-wind-response";
import { createPitchSurfaceMaterial } from "@/game/pitch-material";
import { resolveRuntimeSceneBudget } from "@/game/runtime-scene-budget";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { ktx2, needsKtx2ProceduralFallback, useKtx2Revision } from "@/game/textures/ktx2";
import { pitchTextureSelection } from "@/game/textures/pitch-texture-selection";
import { useResolvedVisual, useVisual } from "@/game/visual-settings";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Quality } from "../Stadium3D";
import { GrassChunks } from "./GrassChunks";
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
import { pitchWearTexture, retainPitchWearTexture } from "./textures/wear";

function useBladeMaterial(color: string, webgl2: boolean, wet: number) {
  const data = useMemo(
    () => createGrassBladeMaterial(color, { webgl2, wet }),
    [color, webgl2, wet],
  );
  return { mat: data.material, uniforms: data.uniforms };
}

export function GrassField({
  sim,
  quality,
  webgl2,
  wet,
}: {
  sim: SimView;
  quality: Quality;
  webgl2: boolean;
  wet: number;
}) {
  const vis = useVisual();
  const pressure = useQualityPressure();
  const budget = useRuntimeSceneBudget();
  const { mat, uniforms } = useBladeMaterial("#46824b", webgl2, wet);
  const activeRef = useRef(false);
  const density = vis.grassDensity * budget.grassDensity;
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(({ camera, clock }, dt) => {
    if (!webgl2) return;
    const heightLimit = activeRef.current ? 21 : 19;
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

export function Pitch({
  quality,
  sim,
  wet,
  mow,
  webgl2,
  lightVector,
  standRings,
  shadeStrength,
}: {
  quality: Quality;
  sim: SimView;
  wet: number;
  mow: MowPattern;
  webgl2: boolean;
  lightVector: readonly [number, number, number];
  standRings: number;
  shadeStrength: number;
}) {
  const textureRevision = useKtx2Revision();
  const compressed = quality === "alta";
  const { albedo: albedoName, roughness: roughnessName } = pitchTextureSelection(mow, compressed);
  const tex = useMemo(() => {
    void textureRevision;
    if (!albedoName) return grassAlbedo(mow);
    const map = ktx2(albedoName);
    return map ?? (needsKtx2ProceduralFallback(albedoName) ? grassAlbedo(mow) : null);
  }, [mow, albedoName, textureRevision]);
  const rough = useMemo(() => {
    void textureRevision;
    if (!roughnessName) return grassRoughness(mow);
    const map = ktx2(roughnessName);
    return map ?? (needsKtx2ProceduralFallback(roughnessName) ? grassRoughness(mow) : null);
  }, [mow, roughnessName, textureRevision]);
  useEffect(() => retainGrassMaps(tex, rough), [tex, rough]);
  // Fine periodic detail, not broad height fields that become blue blotches.
  const norm = useMemo(() => {
    void textureRevision;
    if (quality === "baixa") return null;
    return (compressed ? ktx2("grassDetailNormal") : null) ?? grassNormal(mow);
  }, [quality, compressed, mow, textureRevision]);
  const microRoughness = useMemo(() => {
    void textureRevision;
    return compressed ? (ktx2("grassDetailRough") ?? grassMicroRoughness()) : null;
  }, [compressed, textureRevision]);
  useEffect(() => retainTurfDetail(norm, microRoughness), [norm, microRoughness]);
  const normalScale = useMemo(
    () => new THREE.Vector2(quality === "alta" ? 0.55 : 0.28, quality === "alta" ? 0.55 : 0.28),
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
  const wearOpacity = 0.045 + vis.grassWear * 0.36;
  const markings = useMemo(pitchLinesTexture, []);
  useEffect(() => retainPitchLinesTexture(markings), [markings]);
  const [lx, ly, lz] = lightVector;
  const dynamicParams = useRef({ wearOpacity, shadeStrength, lx, ly, lz, standRings });
  dynamicParams.current = { wearOpacity, shadeStrength, lx, ly, lz, standRings };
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
      high: quality === "alta",
      mergeLayers: webgl2,
      ...(webgl2 && quality !== "baixa"
        ? {
            broadcastSurface: {
              fieldHalf: [FIELD_X + 5, FIELD_Z + 5] as const,
              light: [p.lx, p.ly, p.lz] as const,
              shade: roofPitchShade(
                [p.lx, p.ly, p.lz],
                [FIELD_X, FIELD_Z],
                p.standRings,
                p.shadeStrength,
              ),
            },
          }
        : {}),
    });
  }, [tex, rough, microRoughness, norm, normalScale, markings, wear, tint, wet, quality, webgl2]);
  useEffect(() => {
    const uniforms = surface.userData["pitchUniforms"] as
      | {
          pitchWearOpacity?: { value: number };
          pitchShadeStrength?: { value: number };
          pitchShade?: { value: THREE.Vector4 };
          pitchKeyDirection?: { value: THREE.Vector3 };
        }
      | undefined;
    if (!uniforms) return;
    if (uniforms.pitchWearOpacity)
      uniforms.pitchWearOpacity.value = THREE.MathUtils.clamp(
        Number.isFinite(wearOpacity) ? wearOpacity : 0,
        0,
        0.75,
      );
    const shade = roofPitchShade([lx, ly, lz], [FIELD_X, FIELD_Z], standRings, shadeStrength);
    if (uniforms.pitchShadeStrength) uniforms.pitchShadeStrength.value = shade.strength;
    uniforms.pitchShade?.value.set(shade.edgeX, shade.edgeZ, shade.sideX, shade.sideZ);
    uniforms.pitchKeyDirection?.value.set(lx, ly, lz).normalize();
  }, [surface, wearOpacity, shadeStrength, lx, ly, lz, standRings]);
  useEffect(() => () => surface.dispose(), [surface]);

  const apronGeo = useMemo(() => {
    const w = FIELD_X * 2 + 34;
    const h = FIELD_Z * 2 + 30;
    const g = new THREE.PlaneGeometry(w, h, 8, 8);
    const pos = g.getAttribute("position");
    const colors = new Float32Array(pos.count * 3);
    const inner = new THREE.Color("#163d28");
    const outer = new THREE.Color("#0b1d14");
    const mixed = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const rx = Math.abs(pos.getX(i)) / (w * 0.5);
      const ry = Math.abs(pos.getY(i)) / (h * 0.5);
      const edge = THREE.MathUtils.smoothstep(Math.max(rx, ry), 0.68, 1.0);
      mixed.copy(inner).lerp(outer, edge);
      mixed.toArray(colors, i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, []);
  useEffect(() => () => apronGeo.dispose(), [apronGeo]);

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.04, 0]}
        geometry={apronGeo}
        receiveShadow
      >
        <meshStandardMaterial vertexColors roughness={0.96} />
      </mesh>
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
      {quality !== "baixa" && <GrassField sim={sim} quality={quality} webgl2={webgl2} wet={wet} />}
      {quality !== "baixa" && wet > 0.72 ? <Puddles wet={wet} webgl2={webgl2} /> : null}
      <Goal side={1} quality={quality} sim={sim} />
      <Goal side={-1} quality={quality} sim={sim} />
      <CornerFlags sim={sim} webgl2={webgl2} />
    </group>
  );
}

/**
 * Chuva e neve: partículas instanciadas que caem num volume em volta da
 * câmera, inclinadas pelo vento. Nada de física — só movimento contínuo com
 * recolocação ao chegar ao chão, o que mantém o custo baixíssimo.
 */
