// ============================================================================
//  Atmosphere.tsx
//  Atmosfera do estádio: feixes dos refletores e poeira em suspensão.
//
//  Regras que este arquivo segue (as mesmas do plano de gráficos do projeto):
//   - o custo é fixo: um lote de 4 feixes + 1 nuvem de pontos. Nada
//     aqui cresce com a torcida, com o número de atletas ou com o replay;
//   - nada é desenhado em qualidade baixa;
//   - todo o resto é escalado pelo orçamento de cena (`useRuntimeSceneBudget`),
//     então o governor desliga os detalhes antes de derrubar o quadro;
//   - shader dos feixes (ShaderMaterial) roda somente no caminho WebGL2.
//     A poeira usa material padrão nos dois caminhos.
// ============================================================================

import { capPointSize } from "@/game/point-size-guard";
import { useFrame } from "@react-three/fiber";
import { memo, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useDisposable } from "../useDisposable";

import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";
import type { Weather } from "@/game/matchday";
import { censusRef } from "@/game/scene-census";
import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import { createFloodlightBeams } from "./floodlight-beam";
import { floodlightsOn } from "./floodlight-layout";
import {
  createStadiumCosmeticRng,
  DEFAULT_STADIUM_FIXTURE,
  poolVisibleCount,
} from "./stadium-cosmetics";

const POINT_CAP = capPointSize(10);
export const DUST_POOL_CAPACITY = 420;
const DUST_HALF_SPAN = FIELD_X * 1.1;

export type AtmosQuality = "alta" | "media" | "baixa";
export type AtmosTime = "dia" | "entardecer" | "noite";

/** Quanto cada clima multiplica a névoa que revela o feixe dos refletores. */
const HAZE_BY_WEATHER: Record<Weather, number> = {
  seco: 1,
  molhado: 0.95,
  chuva: 1.35,
  neve: 1.15,
};

/** Textura radial usada pela poeira. */
function radialSprite(
  inner = "rgba(255,255,255,1)",
  outer = "rgba(255,255,255,0)",
): THREE.Texture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.45, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** One draw submission for the four overlapping transparent light shafts. */
function Beams({ color, intensity, haze }: { color: string; intensity: number; haze: number }) {
  const { mesh, material } = useDisposable(() => createFloodlightBeams(color, haze), [color, haze]);
  useFrame((state, dt) => {
    material.uniforms["uTime"]!.value = state.clock.elapsedTime;
    const uniform = material.uniforms["uIntensity"]!;
    uniform.value += (intensity - uniform.value) * (1 - Math.exp(-Math.min(0.1, dt) * 5));
  });
  return <primitive object={mesh} dispose={null} />;
}

/**
 * Poeira em suspensão. Uma única nuvem de pontos que deriva com o vento e
 * embrulha no eixo X: um desenho só para centenas de partículas.
 */
function DustMotes({
  count,
  seed,
  color,
  wind,
  opacity,
  fixtureKey,
  webgl2,
}: {
  count: number;
  seed: number | string;
  color: string;
  wind: number;
  opacity: number;
  fixtureKey: string;
  webgl2: boolean;
}) {
  const points = useRef<THREE.Points>(null);
  const tex = useDisposable(() => radialSprite("rgba(255,255,255,0.9)", "rgba(255,255,255,0)"), []);
  const uniformsRef = useRef({
    uTime: { value: 0 },
    uWind: { value: wind },
  });

  const { positions, speeds, phases } = useMemo(() => {
    const positions = new Float32Array(DUST_POOL_CAPACITY * 3);
    const speeds = new Float32Array(DUST_POOL_CAPACITY);
    const phases = new Float32Array(DUST_POOL_CAPACITY);
    for (let i = 0; i < DUST_POOL_CAPACITY; i++) {
      // Keep the local visual seed in the stream without advancing MatchSim.
      const rand = createStadiumCosmeticRng(fixtureKey, "dust-mote", seed, i);
      positions[i * 3] = (rand() * 2 - 1) * DUST_HALF_SPAN;
      positions[i * 3 + 1] = rand() * 16 + 0.4;
      positions[i * 3 + 2] = (rand() * 2 - 1) * FIELD_Z * 1.15;
      speeds[i] = 0.25 + rand() * 0.85;
      phases[i] = i;
    }
    return { positions, speeds, phases };
  }, [fixtureKey, seed]);

  const geometry = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    return g;
  }, [positions, speeds, phases]);

  useLayoutEffect(() => {
    geometry.setDrawRange(0, count);
  }, [geometry, count]);

  const pointShader = useMemo(() => {
    if (!webgl2) return POINT_CAP;
    const halfSpan = DUST_HALF_SPAN.toFixed(4);
    const span = (DUST_HALF_SPAN * 2).toFixed(4);
    return {
      onBeforeCompile(shader: THREE.WebGLProgramParametersWithUniforms) {
        shader.uniforms["uTime"] = uniformsRef.current.uTime;
        shader.uniforms["uWind"] = uniformsRef.current.uWind;
        shader.vertexShader =
          `attribute float aSpeed;\nattribute float aPhase;\nuniform float uTime;\nuniform float uWind;\n` +
          shader.vertexShader
            .replace(
              "#include <begin_vertex>",
              `#include <begin_vertex>
              float shifted = transformed.x + ${halfSpan} + uTime * uWind * aSpeed * 6.0;
              transformed.x = shifted - ${span} * floor(shifted / ${span}) - ${halfSpan};
              transformed.y += sin(uTime * 0.6 + aPhase) * 0.25;`,
            )
            .replace(
              "#include <fog_vertex>",
              `#include <fog_vertex>\n\tgl_PointSize = min(gl_PointSize, 10.0);`,
            );
      },
      customProgramCacheKey: () => "dust-motes-gpu-10",
    };
  }, [webgl2]);

  useFrame((state, dt) => {
    const step = Math.min(0.05, dt);
    if (webgl2) {
      uniformsRef.current.uTime.value = state.clock.elapsedTime;
      uniformsRef.current.uWind.value = wind;
      return;
    }
    const mesh = points.current;
    if (!mesh) return;
    const attr = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = state.clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const s = speeds[i]!;
      const ix = i * 3;
      const iy = ix + 1;
      arr[ix] = arr[ix]! + wind * s * step * 6;
      arr[iy] = arr[iy]! + Math.sin(t * 0.6 + i) * 0.24 * step;
      // embrulha no eixo X para a nuvem nunca "acabar"
      if (arr[ix]! > DUST_HALF_SPAN) arr[ix] = -DUST_HALF_SPAN;
      if (arr[ix]! < -DUST_HALF_SPAN) arr[ix] = DUST_HALF_SPAN;
    }
    attr.needsUpdate = true;
  });

  if (!tex || count <= 0) return null;
  return (
    <points ref={points} geometry={geometry} frustumCulled={false} renderOrder={2}>
      <pointsMaterial
        key={webgl2 ? "gpu" : "cpu"}
        {...pointShader}
        map={tex}
        color={color}
        size={0.16}
        sizeAttenuation
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </points>
  );
}

/**
 * Os feixes precisam de WebGL2. A poeira usa material padrão do three.js.
 */
export const Atmosphere = memo(function Atmosphere({
  time,
  quality,
  weather = "seco",
  webgl2 = true,
  fixtureKey = DEFAULT_STADIUM_FIXTURE,
}: {
  time: AtmosTime;
  quality: AtmosQuality;
  /** clima da partida (`matchday.ts`) */
  weather?: Weather;
  webgl2?: boolean;
  fixtureKey?: string;
}) {
  const budget = useRuntimeSceneBudget();

  const night = time === "noite";
  const dusk = time === "entardecer";
  // O feixe só existe quando há luz artificial e algo no ar para revelá-lo.
  const haze = (night ? 1 : 0.55) * HAZE_BY_WEATHER[weather];
  const intensity = (night ? 0.5 : 0.3) * (quality === "alta" ? 1 : 0.7);
  const color = night ? "#dcebff" : "#ffd7ac";
  const beamsOn = floodlightsOn(time) && quality !== "baixa" && webgl2 && budget.stage < 6;

  const motes = quality === "alta" ? 420 : quality === "media" ? 180 : 0;
  const moteCount = Math.round(motes * Math.min(1, budget.textureScale + 0.25));
  const moteOpacity = (night ? 0.5 : dusk ? 0.42 : 0.08) * (weather === "chuva" ? 0.5 : 1);
  const wind = weather === "chuva" ? 1.2 : weather === "neve" ? 0.8 : 0.5;

  return (
    <group ref={censusRef("props")} name="atmosphere">
      {beamsOn ? <Beams color={color} intensity={intensity} haze={haze} /> : null}
      {moteCount > 0 ? (
        <DustMotes
          count={poolVisibleCount(moteCount, DUST_POOL_CAPACITY)}
          seed={0}
          color={night ? "#cfe0ff" : "#fff6e6"}
          wind={wind}
          opacity={moteOpacity}
          fixtureKey={fixtureKey}
          webgl2={webgl2}
        />
      ) : null}
    </group>
  );
});

export default Atmosphere;
