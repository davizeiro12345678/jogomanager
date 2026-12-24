// ============================================================================
//  CrowdReaction.tsx
//  Reação da torcida ao que acontece em campo.
//
//  A torcida do projeto já tem geometria, sway e pulso de gol
//  (`CrowdLod`). Este módulo não mexe nisso: ele acrescenta a CAMADA DE
//  REAÇÃO — o que a arquibancada faz em cada tipo de lance:
//
//   - gol            → erupção: flashes de celular, fumaça, bandeiras;
//   - chance clara   → suspiro: flashes esparsos e um "ahhh" visual (brilho);
//   - falta/cartão   → protesto: agito curto e denso;
//   - bola no ataque → zumbido: brilho baixo e constante.
//
//  Custo: 1 nuvem de pontos + 6 sprites de fumaça, todos reciclados. Nenhum
//  objeto é criado durante a partida — o lixo de memória derruba o quadro mais
//  do que qualquer shader.
// ============================================================================

import { capPointSize } from "@/game/point-size-guard";
import { useFrame, useThree } from "@react-three/fiber";

import { memo, useEffect, useMemo, useRef } from "react";

import type React from "react";

import * as THREE from "three";

import { censusRef } from "@/game/scene-census";

import { useRuntimeSceneBudget } from "@/components/game/runtime-budget-context";

import { FIELD_X, FIELD_Z, type SimView } from "@/game/sim";
import {
  createStadiumCosmeticRng,
  DEFAULT_STADIUM_FIXTURE,
  poolVisibleCount,
} from "./stadium-cosmetics";

import {
  CrowdMood,
  CrowdReactionContext,
  CrowdReactionState,
  CrowdSceneState,
  EMPTY,
} from "@/components/game/stadium/crowd-reaction-context";
import type { SupporterMatchday } from "@/game/career-world-types";
import { olaPlans, setOla } from "@/game/crowd-motion";
import { useReducedMotionRef } from "./crowd-reduced-motion";

const POINT_CAP = capPointSize(14);
export const FLASH_POOL_CAPACITY = 240;

/** Decaimento por segundo de cada humor. */
const DECAY: Record<CrowdMood, number> = {
  idle: 0.6,
  buzz: 0.9,
  chance: 0.55,
  erupt: 0.22,
  protest: 0.75,
};

/** Prioridade: um gol atropela um zumbido, um protesto não atropela um gol. */
const RANK: Record<CrowdMood, number> = {
  idle: 0,
  buzz: 1,
  protest: 2,
  chance: 3,
  erupt: 4,
};

/**
 * Observa o jogo e mantém o estado de reação. Roda uma vez por quadro e não
 * aloca nada: os contadores anteriores ficam em refs.
 */
function useReactionTracker(sim: SimView, supporters?: SupporterMatchday) {
  const ref = useRef<CrowdReactionState>({ ...EMPTY });
  const last = useRef({
    goals: 0,
    shots: 0,
    cards: 0,
    fouls: 0,
    minute: 0,
    homeGoals: 0,
    homeShots: 0,
    homeCards: 0,
  });

  useFrame((_, dt) => {
    const state = ref.current;
    const home = sim.stats.home;
    const away = sim.stats.away;
    const goals = home.goals + away.goals;
    const shots = home.shots + away.shots;
    const cards = home.yellow + away.yellow + home.red * 2 + away.red * 2;
    const fouls = home.fouls + away.fouls;
    const minute = sim.minute();
    const prev = last.current;

    let mood: CrowdMood = "idle";
    let side: "home" | "away" = "home";
    let boost = 0;

    if (goals > prev.goals) {
      mood = "erupt";
      side = home.goals > prev.homeGoals ? "home" : "away";
      boost = 1;
    } else if (shots > prev.shots) {
      mood = "chance";
      boost = 0.62;
      // A reação pertence ao lado que acabou de finalizar.
      side = home.shots > prev.homeShots ? "home" : "away";
    } else if (cards > prev.cards) {
      mood = "protest";
      boost = 0.46;
      side = home.yellow + home.red * 2 > prev.homeCards ? "home" : "away";
    } else if (fouls > prev.fouls) {
      mood = "protest";
      boost = 0.28;
    }

    // bola no terço final: zumbido contínuo, sem evento
    if (mood === "idle") {
      const attackingHome = sim.ball.x > FIELD_X * 0.55;
      const attackingAway = sim.ball.x < -FIELD_X * 0.55;
      if (attackingHome || attackingAway) {
        mood = "buzz";
        side = attackingHome ? "home" : "away";
        boost = 0.24;
      }
    }
    if (supporters && mood === "idle" && minute > 0) {
      const against =
        supporters.side === "home" ? away.goals > home.goals : home.goals > away.goals;
      mood =
        supporters.climate === "protesto" || (supporters.climate === "cobrança" && against)
          ? "protest"
          : "buzz";
      side = supporters.side;
      boost = (mood === "protest" ? 0.18 : 0.06) + supporters.intensity * 0.1;
    }

    if (mood !== "idle" && RANK[mood] >= RANK[state.mood]) {
      state.mood = mood;
      state.side = side;
      state.intensity = Math.max(state.intensity, boost);
      state.since = minute;
    }

    // decaimento
    state.intensity = Math.max(
      0,
      state.intensity - Math.min(0.1, Math.max(0, dt)) * DECAY[state.mood],
    );
    if (state.intensity <= 0.001) {
      state.mood = "idle";
      state.intensity = 0;
    }

    prev.goals = goals;
    prev.shots = shots;
    prev.cards = cards;
    prev.fouls = fouls;
    prev.minute = minute;
    prev.homeGoals = home.goals;
    prev.homeShots = home.shots;
    prev.homeCards = home.yellow + home.red * 2;
  }, -1);

  return ref;
}

/** Sprites de fumaça/foguete: seis no máximo, reciclados por fila. */
const PUFFS = 6;

function SmokePlumes({
  reaction,
  color,
  enabled,
}: {
  reaction: React.MutableRefObject<CrowdReactionState>;
  color: string;
  enabled: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const life = useRef<number[]>(new Array(PUFFS).fill(0));
  const origin = useRef<number[]>(new Array(PUFFS).fill(0));

  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const size = 64;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, "rgba(255,255,255,0.85)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.28)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  useEffect(() => () => texture?.dispose(), [texture]);

  useFrame((state, dt) => {
    if (!enabled) return;
    const reactionState = reaction.current;
    // dispara uma leva quando o gol acontece
    if (
      reactionState.mood === "erupt" &&
      reactionState.intensity > 0.85 &&
      life.current.every((v) => v <= 0)
    ) {
      const side = reactionState.side === "home" ? 1 : -1;
      for (let i = 0; i < PUFFS; i++) {
        life.current[i] = 1;
        origin.current[i] = side;
      }
    }
    for (let i = 0; i < PUFFS; i++) {
      const sprite = sprites.current[i];
      if (!sprite) continue;
      const l = life.current[i]!;
      if (l <= 0) {
        sprite.visible = false;
        continue;
      }
      const next = Math.max(0, l - dt * 0.22);
      life.current[i] = next;
      sprite.visible = true;
      const age = 1 - next;
      const side = origin.current[i]!;
      const spread = (i - (PUFFS - 1) / 2) * 3.4;
      sprite.position.set(
        side * (FIELD_X * 0.72) + spread,
        7 + age * 16,
        (i % 2 === 0 ? 1 : -1) * FIELD_Z * (0.55 + (i % 3) * 0.12),
      );
      const scale = 3 + age * 9;
      sprite.scale.set(scale, scale, 1);
      const material = sprite.material as THREE.SpriteMaterial;
      material.opacity = Math.sin(Math.min(1, age * 1.4) * Math.PI) * 0.5;
    }
    void state;
  });

  if (!enabled || !texture) return null;
  return (
    <group ref={group}>
      {Array.from({ length: PUFFS }, (_, i) => (
        <sprite
          key={`puff-${i}`}
          ref={(node) => {
            sprites.current[i] = node;
          }}
          visible={false}
          renderOrder={5}
        >
          <spriteMaterial
            map={texture}
            color={color}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            toneMapped={false}
          />
        </sprite>
      ))}
    </group>
  );
}

/**
 * Flashes de celular na arquibancada: um desenho só, e cada ponto acende
 * sozinho e por um instante. Em bloco, a arquibancada inteira piscava junta.
 */
function FlashBursts({
  reaction,
  count,
  seed,
  fixtureKey,
}: {
  reaction: React.MutableRefObject<CrowdReactionState>;
  count: number;
  seed: string;
  fixtureKey: string;
}) {
  const ref = useRef<THREE.Points>(null);
  const time = useMemo(() => ({ value: 0 }), []);
  const cloud = useMemo(() => {
    const positions = new Float32Array(FLASH_POOL_CAPACITY * 3);
    for (let i = 0; i < FLASH_POOL_CAPACITY; i++) {
      const rand = createStadiumCosmeticRng(fixtureKey, "crowd-flash", seed, i);
      const along = rand() * 2 - 1;
      const side = rand() < 0.5 ? -1 : 1;
      // Sobre as cabeças do anel inferior, que sobe quase um metro por metro.
      const back = rand() * 8;
      const end = rand() < 0.36;
      positions[i * 3] = end ? side * (FIELD_X + 10 + back) : along * FIELD_X;
      positions[i * 3 + 1] = 3.4 + back * 0.967;
      positions[i * 3 + 2] = end ? along * FIELD_Z : side * (FIELD_Z + 7 + back);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, [fixtureKey, seed]);
  useEffect(() => () => cloud.dispose(), [cloud]);
  const compile = useMemo<THREE.PointsMaterial["onBeforeCompile"]>(
    () => (shader) => {
      shader.uniforms["flashTime"] = time;
      POINT_CAP.onBeforeCompile(shader);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float flashTime;")
        .replace(
          "#include <fog_vertex>",
          `#include <fog_vertex>
float flashSeat = fract(position.x * 7.13 + position.z * 3.71);
float flashNow = smoothstep(0.93, 1.0, sin(flashTime * (1.1 + flashSeat) + flashSeat * 97.0));
gl_PointSize *= flashNow;
// Some drivers draw a point of size zero as one pixel: send it off the picture.
if (flashNow <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`,
        );
    },
    [time],
  );

  useFrame(({ clock }) => {
    const points = ref.current;
    if (!points) return;
    time.value = clock.elapsedTime;
    points.geometry.setDrawRange(0, count);
    const { mood, intensity } = reaction.current;
    const base = mood === "erupt" ? 1.5 : mood === "chance" ? 0.7 : 0.2;
    const material = points.material as THREE.PointsMaterial;
    material.opacity = Math.min(1, base * intensity);
    points.visible = material.opacity > 0.01;
  });

  return (
    <points ref={ref} geometry={cloud} frustumCulled={false} renderOrder={6}>
      <pointsMaterial
        size={0.55}
        sizeAttenuation
        color="#ffffff"
        transparent
        opacity={0}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        onBeforeCompile={compile}
        customProgramCacheKey={FLASH_PROGRAM_KEY}
      />
    </points>
  );
}
const FLASH_PROGRAM_KEY = () => "crowd-flash-v3";

/**
 * Reação completa. `night` liga os flashes (de dia eles não fazem sentido) e
 * `quality` corta tudo no tier baixo, onde cada ponto conta.
 */
export const CrowdReaction = memo(function CrowdReaction({
  sim,
  quality,
  night,
  color = "#ffb347",
  supporters,
  fixtureKey = DEFAULT_STADIUM_FIXTURE,
}: {
  sim: SimView;
  quality: "alta" | "media" | "baixa";
  night: boolean;
  color?: string;
  supporters?: SupporterMatchday | undefined;
  fixtureKey?: string;
}) {
  const budget = useRuntimeSceneBudget();
  const reaction = useReactionTracker(sim, supporters);
  const scene = useThree((state) => state.scene);
  const reducedMotion = useReducedMotionRef();
  const plans = useMemo(() => olaPlans(createStadiumCosmeticRng(fixtureKey, "ola")), [fixtureKey]);
  const shared = useMemo<CrowdSceneState>(
    () => ({ reaction, ola: { x: 0, y: 0 }, still: false }),
    [reaction],
  );
  useEffect(() => {
    scene.userData["crowdReactionState"] = shared;
    return () => {
      if (scene.userData["crowdReactionState"] === shared)
        delete scene.userData["crowdReactionState"];
    };
  }, [scene, shared]);
  useFrame(({ clock }) => {
    shared.still = reducedMotion.current === true;
    setOla(shared.ola, plans, clock.elapsedTime);
    if (shared.still) shared.ola.y = 0;
  }, -1);

  const flashes =
    quality === "baixa" || budget.stage >= 7
      ? 0
      : poolVisibleCount(
          Math.round((quality === "alta" ? 240 : 96) * budget.textureScale),
          FLASH_POOL_CAPACITY,
        );
  const smoke = quality !== "baixa" && budget.stage < 8;

  return (
    <CrowdReactionContext.Provider value={reaction}>
      <group ref={censusRef("crowd")} name="crowd-reaction">
        {night && flashes > 0 ? (
          <FlashBursts
            reaction={reaction}
            count={flashes}
            seed={`stadium-crowd:${sim.home.clubId}:${sim.away.clubId}`}
            fixtureKey={fixtureKey}
          />
        ) : null}
        {smoke ? <SmokePlumes reaction={reaction} color={color} enabled /> : null}
      </group>
    </CrowdReactionContext.Provider>
  );
});

export default CrowdReaction;
