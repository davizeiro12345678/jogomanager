// ============================================================================
//  world.ts
//  Monta o mundo do jogo (clubes, edições e clube criado) de acordo com a
//  campanha ativa. Trocar de campanha desfaz o mundo anterior antes de montar
//  o novo, então uma campanha nunca contamina a outra.
// ============================================================================

import { CLUBS } from "@/game/data/leagues";
import { applyCustomToWorld, revertCustomWorld } from "@/lib/customData";
import { CATALOG_EVENT, loadDbCatalog } from "@/lib/db-catalog";
import {
  applyMyClubToWorld,
  clearMyClub,
  completeMyClub,
  readMyClub,
  restoreWorld,
  writeMyClub,
} from "@/lib/myClub";
import { activeWorldId, newWorldId, setActiveWorld } from "@/lib/world-scope";

function applyOwnData() {
  // As edições podem ser sobre o clube criado, então ele entra primeiro.
  applyMyClubToWorld();
  applyCustomToWorld();
}

/** Monta o mundo da campanha ativa. Chamado no boot do app. */
export function applyWorld() {
  void loadDbCatalog();
  applyOwnData();
}

let initialized = false;
/** Route entry and quick-play intent share one successful boot. Failures retry. */
export default function initializeWorld() {
  if (initialized) return;
  applyWorld();
  initialized = true;
  // A atualização diária do catálogo chega depois e devolve à liga o clube que
  // cedeu a vaga ao clube criado.
  if (typeof window !== "undefined") window.addEventListener(CATALOG_EVENT, applyOwnData);
}

/** Desfaz tudo que a campanha ativa injetou no mundo. */
export function unloadWorld() {
  const my = readMyClub();
  if (my) restoreWorld(my);
  revertCustomWorld();
}

/** Troca para outra campanha já existente. */
export function switchWorld(worldId: string) {
  if (worldId === activeWorldId()) return;
  unloadWorld();
  setActiveWorld(worldId);
  applyWorld();
}

/** Cria um mundo novo e vazio para uma campanha que está começando agora. */
export function startWorldForNewCareer(clubId: string): string {
  unloadWorld();
  const id = newWorldId(clubId);
  setActiveWorld(id);
  applyWorld();
  return id;
}

/**
 * Guarda o mundo de agora. O que ela devolve volta a ele, para quando um save que
 * trouxe o próprio clube não é aceito: a carreira aberta continua com o clube dela.
 */
export function rememberWorld(): () => void {
  const world = activeWorldId();
  const hadClub = readMyClub() !== null;
  return () => {
    switchWorld(world);
    if (!hadClub && readMyClub()) {
      clearMyClub();
      applyWorld();
    }
  };
}

/**
 * Põe no jogo o clube que veio dentro do save, quando este navegador ainda não
 * o tem. O clube de outra carreira continua guardado no mundo dela.
 */
export function ensureCreatedClub(created: unknown): boolean {
  const club = completeMyClub(created);
  if (!club) return false;
  initializeWorld();
  const own = readMyClub();
  if (own?.id === club.id && CLUBS[club.id]) return true;
  if (own && own.id !== club.id) startWorldForNewCareer(club.id);
  try {
    writeMyClub(club);
  } catch {
    // Sem espaço para guardar: ele vale nesta visita.
  }
  return true;
}
