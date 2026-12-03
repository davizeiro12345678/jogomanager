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
import { memo, useMemo, useRef } from "react";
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

let sharedMote: THREE.Texture | null | undefined;
function moteTexture(): THREE.Texture | null {
  if (sharedMote === undefined)
    sharedMote = radialSprite("rgba(255,255,255,0.9)", "rgba(255,255,255,0)");
  return sharedMote;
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
}: {
  count: number;
  seed: number | string;
  color: string;
  wind: number;
  opacity: number;
  fixtureKey: string;
}) {
  const points = useRef<THREE.Points>(null);
  const tex = moteTexture();
  const { positions, speeds } = useMemo(() => {
    const positions = new Float32Array(DUST_POOL_CAPACITY * 3);
    const speeds = new Float32Array(DUST_POOL_CAPACITY);
    for (let i = 0; i < DUST_POOL_CAPACITY; i++) {
      // Keep the local visual seed in the stream without advancing MatchSim.
      const rand = createStadiumCosmeticRng(fixtureKey, "dust-mote", seed, i);
      positions[i * 3] = (rand() * 2 - 1) * FIELD_X * 1.1;
      positions[i * 3 + 1] = rand() * 16 + 0.4;
      positions[i * 3 + 2] = (rand() * 2 - 1) * FIELD_Z * 1.15;
      speeds[i] = 0.25 + rand() * 0.85;
    }
    return { positions, speeds };
  }, [fixtureKey, seed]);

  const geometry = useDisposable(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, [positions]);
  useFrame((state, dt) => {
    const mesh = points.current;
    if (!mesh) return;
    const attr = mesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = state.clock.elapsedTime;
    const step = Math.min(0.05, dt);
    mesh.geometry.setDrawRange(0, count);
    for (let i = 0; i < count; i++) {
      const s = speeds[i]!;
      const ix = i * 3;
      const iy = ix + 1;
      arr[ix] = arr[ix]! + wind * s * step * 6;
      arr[iy] = arr[iy]! + Math.sin(t * 0.6 + i) * 0.004;
      // embrulha no eixo X para a nuvem nunca "acabar"
      if (arr[ix]! > FIELD_X * 1.1) arr[ix] = -FIELD_X * 1.1;
      if (arr[ix]! < -FIELD_X * 1.1) arr[ix] = FIELD_X * 1.1;
    }
    attr.needsUpdate = true;
  });

  if (!tex || count <= 0) return null;
  return (
    <points ref={points} geometry={geometry} frustumCulled={false} renderOrder={2}>
      <pointsMaterial
        {...POINT_CAP}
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
  const moteOpacity = (night ? 0.5 : dusk ? 0.42 : 0.28) * (weather === "chuva" ? 0.5 : 1);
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
        />
      ) : null}
    </group>
  );
});

export default Atmosphere;
