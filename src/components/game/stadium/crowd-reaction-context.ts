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
//  Custo: 3 nuvens de pontos + 6 sprites de fumaça, todos reciclados. Nenhum
//  objeto é criado durante a partida — o lixo de memória derruba o quadro mais
//  do que qualquer shader.
// ============================================================================

import { createContext, useContext } from "react";

import type React from "react";

import type * as THREE from "three";

import type { SupporterMatchday } from "@/game/career-world-types";

export type CrowdMood = "idle" | "buzz" | "chance" | "erupt" | "protest";

export interface CrowdReactionState {
  mood: CrowdMood;
  /** 0 a 1, decai sozinho */
  intensity: number;
  /** lado que provocou a reação ("home" = a favor do mandante) */
  side: "home" | "away";
  /** minuto do último evento que gerou reação */
  since: number;
}

export const EMPTY: CrowdReactionState = { mood: "idle", intensity: 0, side: "home", since: 0 };

/** Contexto para outros subsistemas (câmera, narração) lerem o clima da torcida. */
export const CrowdReactionContext = createContext<React.MutableRefObject<CrowdReactionState>>({
  current: EMPTY,
});

export function useCrowdReaction(): React.MutableRefObject<CrowdReactionState> {
  return useContext(CrowdReactionContext);
}

/** What `CrowdReaction` leaves on the scene for the stands and their flags. */
export interface CrowdSceneState {
  reaction: React.MutableRefObject<CrowdReactionState>;
  /** Angle and strength of the running ola. */
  ola: { x: number; y: number };
  /** The player asked for less motion. */
  still: boolean;
}
export const crowdSceneState = (scene: THREE.Scene) =>
  scene.userData["crowdReactionState"] as CrowdSceneState | undefined;

export interface CrowdFeelUniforms {
  crowdTime: { value: number };
  crowdPulse: { value: number };
  crowdAgitation: { value: number };
  crowdOla: { value: THREE.Vector4 };
}

/** Hands the mood of the match to the crowd shader. Runs once per frame. */
export function feedCrowd(
  uniforms: CrowdFeelUniforms,
  scene: THREE.Scene,
  time: number,
  dt: number,
  goal: number,
  supporters?: SupporterMatchday,
) {
  const state = crowdSceneState(scene);
  const { mood, intensity, side } = state?.reaction.current ?? EMPTY;
  const surge = mood === "erupt" ? 1 : mood === "chance" ? 0.8 : mood === "buzz" ? 0.18 : 0;
  uniforms.crowdTime.value = time;
  // A stand takes a moment to leave its chairs: it never snaps up.
  uniforms.crowdPulse.value +=
    (Math.max(goal, intensity * surge) - uniforms.crowdPulse.value) * (1 - Math.exp(-dt * 7));
  const climate =
    supporters?.climate === "protesto" ? 1 : supporters?.climate === "cobrança" ? 0.4 : 0;
  uniforms.crowdAgitation.value = Math.max(
    climate * (supporters?.intensity ?? 0),
    intensity * (mood === "protest" ? 1 : mood === "chance" ? 0.55 : 0.22),
  );
  // Nobody starts an ola in protest, and a goal or a chance ends the one running.
  const calm = climate === 1 ? 0 : mood === "buzz" ? 1 : Math.max(0, 1 - intensity * 2);
  // The side turns fast but not in one frame: a home chance can end in a goal
  // of the visitors with both stands still on their feet.
  const { value } = uniforms.crowdOla;
  value.set(
    state?.ola?.x ?? 0,
    (state?.ola?.y ?? 0) * calm,
    state?.still ? 0.15 : 1,
    value.w + ((side === "away" ? 1 : 0) - value.w) * (1 - Math.exp(-dt * 25)),
  );
}
