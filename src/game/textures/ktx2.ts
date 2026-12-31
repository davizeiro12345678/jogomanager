// ============================================================================
//  ktx2.ts
//  Texturas de alta definição pré-compiladas em KTX2 (Basis/ETC1S).
//
//  Os mapas de microfibra, suor, pele, cabelo, chuteira, caneleira e meião são
//  gerados fora do jogo em 1024², comprimidos para o formato nativo da GPU e
//  servidos pela CDN. Vantagem sobre as texturas desenhadas em canvas:
//   • muito mais detalhe (1024² com mipmaps) sem custo de CPU no carregamento;
//   • ocupam pouca memória de vídeo (blocos comprimidos, não RGBA);
//   • um único download em cache para todos os 22 atletas.
//
//  Enquanto os arquivos não chegam, os materiais continuam usando as texturas
//  procedurais antigas: nada trava e nada fica sem relevo.
// ============================================================================

import * as THREE from "three";
import { useSyncExternalStore } from "react";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { deviceTextureDecodeWorkers } from "@/game/device-workload";
import type { MowPattern } from "@/components/game/stadium/textures/grass";
import { BoundedWorkQueue } from "@/game/bounded-work-queue";
import { gpuTexturePolicy, prepareGpuTexture } from "./gpu-texture-policy";
import { TextureRendererOwners } from "./texture-owners";
import {
  canRequestTexture,
  isPermanentTextureDecodeError,
  needsProceduralTextureFallback,
  scheduleTextureRetry,
  textureFailureAfter,
  textureHttpStatus,
  type TextureFailure,
} from "./texture-load-policy";

export type Ktx2Name =
  | "fiberNormal"
  | "fiberRough"
  | "skinNormal"
  | "skinDetailNormal"
  | "sweatNormal"
  | "sweatMask"
  | "hairNormal"
  | "hairDetailNormal"
  | "hairRough"
  | "bootNormal"
  | "bootRough"
  | "shinNormal"
  | "shinRough"
  | "sockNormal";
export type StadiumKtx2Name =
  | "grassNormal"
  | "grassRough"
  | "grassDetailNormal"
  | "grassDetailRough"
  | "concreteAlbedo"
  | "concreteDetailNormal"
  | "concreteRough"
  | "netMask"
  | "ballAlbedo"
  | "ballRough"
  | "ballRelief";
export type DetailKtx2Name =
  | "jersey_solid_normal"
  | "jersey_solid_rough"
  | "jersey_stripes_normal"
  | "jersey_stripes_rough"
  | "jersey_pin_normal"
  | "jersey_pin_rough"
  | "jersey_hoops_normal"
  | "jersey_hoops_rough"
  | "jersey_sash_normal"
  | "jersey_sash_rough"
  | "jersey_halves_normal"
  | "jersey_halves_rough"
  | "jersey_checks_normal"
  | "jersey_checks_rough"
  | "shorts_plain_normal"
  | "shorts_mesh_normal"
  | "shorts_stitched_normal"
  | "socks_rib_normal"
  | "socks_fine_normal"
  | "socks_heavy_normal"
  | "boot_leather_normal"
  | "boot_synthetic_normal"
  | "boot_knit_normal"
  | "skin_light_normal"
  | "skin_medium_normal"
  | "skin_dark_normal";
export type PitchTextureName = `pitch-${MowPattern}`;
export type TextureName = Ktx2Name | StadiumKtx2Name | DetailKtx2Name | PitchTextureName;

const MATCH_MATERIALS = "/textures/match-v2/";
const STUDIO_MATERIALS = "/textures/studio-v1/";

/** repetição de cada mapa sobre a malha do jogador */
const SOURCES: Record<
  TextureName,
  { url: string; repeat: number | readonly [number, number]; color?: boolean; fineDetail?: boolean }
> = {
  fiberNormal: { url: STUDIO_MATERIALS + "fiber_normal.ktx2", repeat: 6 },
  fiberRough: { url: STUDIO_MATERIALS + "fiber_rough.ktx2", repeat: 6 },
  skinNormal: { url: STUDIO_MATERIALS + "skin_normal.ktx2", repeat: 4 },
  skinDetailNormal: {
    url: MATCH_MATERIALS + "skin-normal.ktx2",
    repeat: 3,
    fineDetail: true,
  },
  sweatNormal: { url: STUDIO_MATERIALS + "sweat_normal.ktx2", repeat: 3 },
  sweatMask: { url: STUDIO_MATERIALS + "sweat_mask.ktx2", repeat: 3 },
  hairNormal: { url: STUDIO_MATERIALS + "hair_normal.ktx2", repeat: 3 },
  hairDetailNormal: { url: MATCH_MATERIALS + "hair-normal.ktx2", repeat: 2, fineDetail: true },
  hairRough: { url: STUDIO_MATERIALS + "hair_rough.ktx2", repeat: 3 },
  bootNormal: { url: STUDIO_MATERIALS + "boot_normal.ktx2", repeat: 3 },
  bootRough: { url: STUDIO_MATERIALS + "boot_rough.ktx2", repeat: 3 },
  shinNormal: { url: STUDIO_MATERIALS + "shin_normal.ktx2", repeat: 2 },
  shinRough: { url: STUDIO_MATERIALS + "shin_rough.ktx2", repeat: 2 },
  sockNormal: { url: STUDIO_MATERIALS + "sock_normal.ktx2", repeat: 4 },
  grassNormal: { url: STUDIO_MATERIALS + "grass_normal.ktx2", repeat: 6 },
  grassDetailNormal: {
    url: MATCH_MATERIALS + "turf-normal.ktx2",
    repeat: [48, 32],
    fineDetail: true,
  },
  grassDetailRough: {
    url: MATCH_MATERIALS + "turf-rough.ktx2",
    repeat: [48, 32],
    fineDetail: true,
  },
  grassRough: { url: STUDIO_MATERIALS + "grass_rough.ktx2", repeat: 6 },
  concreteAlbedo: { url: MATCH_MATERIALS + "concrete-albedo.ktx2", repeat: 1, color: true },
  concreteRough: { url: MATCH_MATERIALS + "concrete-rough.ktx2", repeat: 1 },
  concreteDetailNormal: { url: MATCH_MATERIALS + "concrete-normal.ktx2", repeat: 1 },
  netMask: { url: STUDIO_MATERIALS + "net_mask.ktx2", repeat: 1 },
  ballAlbedo: { url: MATCH_MATERIALS + "ball-albedo.ktx2", repeat: 1, color: true },
  ballRough: { url: MATCH_MATERIALS + "ball-rough.ktx2", repeat: 1 },
  ballRelief: { url: MATCH_MATERIALS + "ball-relief.ktx2", repeat: 1 },
  "pitch-checker": { url: MATCH_MATERIALS + "pitch-checker.ktx2", repeat: 1, color: true },
  "pitch-stripes": { url: MATCH_MATERIALS + "pitch-stripes.ktx2", repeat: 1, color: true },
  "pitch-rings": { url: MATCH_MATERIALS + "pitch-rings.ktx2", repeat: 1, color: true },
  "pitch-diagonal": { url: MATCH_MATERIALS + "pitch-diagonal.ktx2", repeat: 1, color: true },
  "pitch-wide": { url: MATCH_MATERIALS + "pitch-wide.ktx2", repeat: 1, color: true },
  "pitch-diamond": { url: MATCH_MATERIALS + "pitch-diamond.ktx2", repeat: 1, color: true },
  "pitch-fine": { url: MATCH_MATERIALS + "pitch-fine.ktx2", repeat: 1, color: true },
  "pitch-spiral": { url: MATCH_MATERIALS + "pitch-spiral.ktx2", repeat: 1, color: true },
  "pitch-bands": { url: MATCH_MATERIALS + "pitch-bands.ktx2", repeat: 1, color: true },
  jersey_solid_normal: {
    url: MATCH_MATERIALS + "fabric-normal.ktx2",
    repeat: 6,
    fineDetail: true,
  },
  jersey_solid_rough: { url: MATCH_MATERIALS + "fabric-rough.ktx2", repeat: 6, fineDetail: true },
  jersey_stripes_normal: { url: STUDIO_MATERIALS + "jersey_stripes_normal.ktx2", repeat: 6 },
  jersey_stripes_rough: { url: STUDIO_MATERIALS + "jersey_stripes_rough.ktx2", repeat: 6 },
  jersey_pin_normal: { url: STUDIO_MATERIALS + "jersey_pin_normal.ktx2", repeat: 6 },
  jersey_pin_rough: { url: STUDIO_MATERIALS + "jersey_pin_rough.ktx2", repeat: 6 },
  jersey_hoops_normal: { url: STUDIO_MATERIALS + "jersey_hoops_normal.ktx2", repeat: 6 },
  jersey_hoops_rough: { url: STUDIO_MATERIALS + "jersey_hoops_rough.ktx2", repeat: 6 },
  jersey_sash_normal: { url: STUDIO_MATERIALS + "jersey_sash_normal.ktx2", repeat: 6 },
  jersey_sash_rough: { url: STUDIO_MATERIALS + "jersey_sash_rough.ktx2", repeat: 6 },
  jersey_halves_normal: { url: STUDIO_MATERIALS + "jersey_halves_normal.ktx2", repeat: 6 },
  jersey_halves_rough: { url: STUDIO_MATERIALS + "jersey_halves_rough.ktx2", repeat: 6 },
  jersey_checks_normal: { url: STUDIO_MATERIALS + "jersey_checks_normal.ktx2", repeat: 6 },
  jersey_checks_rough: { url: STUDIO_MATERIALS + "jersey_checks_rough.ktx2", repeat: 6 },
  shorts_plain_normal: { url: STUDIO_MATERIALS + "shorts_plain_normal.ktx2", repeat: 6 },
  shorts_mesh_normal: { url: STUDIO_MATERIALS + "shorts_mesh_normal.ktx2", repeat: 6 },
  shorts_stitched_normal: { url: STUDIO_MATERIALS + "shorts_stitched_normal.ktx2", repeat: 6 },
  socks_rib_normal: { url: STUDIO_MATERIALS + "socks_rib_normal.ktx2", repeat: 6 },
  socks_fine_normal: { url: STUDIO_MATERIALS + "socks_fine_normal.ktx2", repeat: 6 },
  socks_heavy_normal: { url: STUDIO_MATERIALS + "socks_heavy_normal.ktx2", repeat: 6 },
  boot_leather_normal: { url: STUDIO_MATERIALS + "boot_leather_normal.ktx2", repeat: 3 },
  boot_synthetic_normal: { url: STUDIO_MATERIALS + "boot_synthetic_normal.ktx2", repeat: 3 },
  boot_knit_normal: { url: STUDIO_MATERIALS + "boot_knit_normal.ktx2", repeat: 3 },
  skin_light_normal: { url: STUDIO_MATERIALS + "skin_light_normal.ktx2", repeat: 3 },
  skin_medium_normal: { url: STUDIO_MATERIALS + "skin_medium_normal.ktx2", repeat: 3 },
  skin_dark_normal: { url: STUDIO_MATERIALS + "skin_dark_normal.ktx2", repeat: 3 },
};

const loaded = new Map<TextureName, THREE.Texture>();
const requested = new Set<TextureName>();
const pending = new Set<TextureName>();
const failures = new Map<TextureName, TextureFailure>();
const retryTimers = new Map<TextureName, () => void>();
let loader: KTX2Loader | null = null;
let loadQueue: BoundedWorkQueue | null = null;
let started = false;
let generation = 0;
let policy = gpuTexturePolicy();
type TextureRenderer = THREE.WebGLRenderer | import("three/webgpu").WebGPURenderer;
const owners = new TextureRendererOwners<TextureRenderer>();
const supportProfiles = new WeakMap<object, string>();
let decoderProfile: string | undefined;
let unavailable = false;
export const gpuTextureStats = {
  residentBytes: 0,
  residentTextures: 0,
  droppedMips: 0,
  rejectedUncompressed: 0,
  rejectedOverBudget: 0,
};
const listeners = new Set<(reset?: boolean) => void>();
let revision = 0;
let disposing = false;
let notifyScheduled = false;

function notifyKtx2Change(reset = false) {
  notifyScheduled = false;
  revision += 1;
  for (const fn of listeners) fn(reset);
}

/** Coalesce bursts of asset arrivals/failures in the same turn into one listener pass. */
function scheduleKtx2Change() {
  if (notifyScheduled) return;
  notifyScheduled = true;
  const scheduledGeneration = generation;
  queueMicrotask(() => {
    if (!notifyScheduled || scheduledGeneration !== generation) return;
    notifyKtx2Change(false);
  });
}
/** Re-render only when a compressed asset arrives; no per-frame checks. */
export function useKtx2Revision(): number {
  return useSyncExternalStore(
    onKtx2Ready,
    () => revision,
    () => 0,
  );
}

/** avisa quem depende das texturas (o cache de materiais) que elas chegaram */
export function onKtx2Ready(fn: (reset?: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** textura já disponível, ou null enquanto o download não terminou */
export function ktx2(name: TextureName): THREE.Texture | null {
  if (!owners.compatible) return null;
  const texture = loaded.get(name);
  if (!texture && !disposing) requestKtx2([name]);
  return texture ?? null;
}

/**
 * True only after a compressed request cannot recover on this device. Callers
 * use it to defer expensive canvas fallback generation while KTX2 is loading.
 */
export function needsKtx2ProceduralFallback(name: TextureName): boolean {
  return unavailable || !owners.compatible || needsProceduralTextureFallback(failures.get(name));
}

/** Only fetch new high-quality variants that are actually visible in this match. */
export function requestKtx2(names: readonly TextureName[]): void {
  if (!loader || !owners.compatible) {
    for (const name of names) pending.add(name);
    return;
  }
  for (const name of names) {
    if (
      loaded.has(name) ||
      requested.has(name) ||
      !canRequestTexture(failures.get(name), Date.now())
    )
      continue;
    retryTimers.get(name)?.();
    retryTimers.delete(name);
    requested.add(name);
    const src = SOURCES[name];
    const activeLoader = loader;
    const activeGeneration = generation;
    loadQueue?.enqueue(
      name,
      () =>
        new Promise<void>((resolve) => {
          if (activeGeneration !== generation || loader !== activeLoader) {
            resolve();
            return;
          }
          const onError = (error: unknown) => {
            resolve();
            if (activeGeneration !== generation || loader !== activeLoader) return;
            const failure = textureFailureAfter(
              failures.get(name),
              Date.now(),
              textureHttpStatus(error),
              isPermanentTextureDecodeError(error),
            );
            failures.set(name, failure);
            scheduleKtx2Change();
            requested.delete(name);
            const cancel = scheduleTextureRetry(failure, Date.now(), () => {
              retryTimers.delete(name);
              if (!loaded.has(name)) requestKtx2([name]);
            });
            if (cancel) retryTimers.set(name, cancel);
          };
          try {
            activeLoader.load(
              src.url,
              (tex) => {
                resolve();
                if (activeGeneration !== generation || loader !== activeLoader) {
                  tex.dispose();
                  return;
                }
                retryTimers.get(name)?.();
                retryTimers.delete(name);
                const prepared = prepareGpuTexture(tex, Boolean(src.color), policy, src.fineDetail);
                if (
                  !prepared.compressed ||
                  gpuTextureStats.residentBytes + prepared.bytes > policy.residentBudget
                ) {
                  if (!prepared.compressed) gpuTextureStats.rejectedUncompressed += 1;
                  else gpuTextureStats.rejectedOverBudget += 1;
                  tex.dispose();
                  requested.delete(name);
                  failures.set(name, {
                    attempts: 3,
                    retryAt: Number.POSITIVE_INFINITY,
                    permanent: true,
                  });
                  scheduleKtx2Change();
                  return;
                }
                tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
                if (typeof src.repeat === "number") tex.repeat.set(src.repeat, src.repeat);
                else tex.repeat.set(...src.repeat);
                tex.colorSpace = src.color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
                tex.needsUpdate = true;
                loaded.set(name, tex);
                gpuTextureStats.residentBytes += prepared.bytes;
                gpuTextureStats.residentTextures = loaded.size;
                gpuTextureStats.droppedMips += prepared.droppedMips;
                failures.delete(name);
                scheduleKtx2Change();
              },
              undefined,
              onError,
            );
          } catch (error) {
            // A synchronous loader exception must use the same bounded recovery path.
            onError(error);
          }
        }),
    );
  }
}

/**
 * Inicia o download uma única vez. Precisa do renderer para saber quais
 * formatos comprimidos a GPU aceita (ASTC, BC7, ETC2, …).
 */
export function initKtx2(
  renderer: THREE.WebGLRenderer | import("three/webgpu").WebGPURenderer,
): void {
  if (started || typeof window === "undefined") return;
  // Reserve two temporary shared-WASM lanes during stadium preparation.
  const decodeWorkers = Math.min(2, deviceTextureDecodeWorkers());
  if (decodeWorkers === 0) {
    unavailable = true;
    notifyKtx2Change();
    return;
  }
  started = true;
  decoderProfile = supportProfiles.get(renderer);
  loadQueue = new BoundedWorkQueue(decodeWorkers);

  loader = new KTX2Loader()
    .setTranscoderPath("/basis/csp-v1/")
    .setWorkerLimit(decodeWorkers)
    .detectSupport(renderer);
  policy = gpuTexturePolicy(
    (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    renderer instanceof THREE.WebGLRenderer ? renderer.capabilities.getMaxAnisotropy() : 4,
  );
  requestKtx2([...pending]);
  pending.clear();
}

/** Keep shared textures alive while a scene uses them; release after the last scene leaves. */
export function retainKtx2(
  renderer: THREE.WebGLRenderer | import("three/webgpu").WebGPURenderer,
): () => void {
  // Every Canvas detects its own supported formats, including cold studio
  // access and a replacement renderer after context recovery. The shared
  // decoder still owns only one bounded worker pool.
  let profile = supportProfiles.get(renderer);
  if (profile === undefined) {
    const detector = new KTX2Loader().detectSupport(renderer);
    profile =
      JSON.stringify(
        (detector as KTX2Loader & { workerConfig?: Record<string, boolean> }).workerConfig,
      ) ?? "unknown";
    detector.dispose();
    supportProfiles.set(renderer, profile);
  }
  const firstOwner = owners.count === 0;
  const compatibleBefore = owners.compatible;
  const releaseOwner = owners.acquire(renderer, profile);
  if (started && owners.compatible && decoderProfile !== profile) disposeKtx2();
  const wasStarted = started;
  initKtx2(renderer);
  // A restored first Canvas can have mounted consumers even though disposal
  // cleared the request queue. Compatibility remains true across zero owners.
  if ((firstOwner && !wasStarted && started) || compatibleBefore !== owners.compatible) {
    notifyKtx2Change();
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const previous = owners.compatible;
    releaseOwner();
    if (previous !== owners.compatible) {
      const remainingRenderer = owners.firstRenderer;
      if (remainingRenderer && owners.profile !== decoderProfile) {
        disposeKtx2();
        initKtx2(remainingRenderer);
      }
      notifyKtx2Change();
      requestKtx2([...pending]);
      pending.clear();
    }
    queueMicrotask(() => {
      if (owners.count === 0) disposeKtx2();
    });
  };
}

/** libera tudo (troca de cena / descarte do renderer) */
export function disposeKtx2(): void {
  generation += 1;
  loadQueue?.clear();
  loadQueue = null;
  for (const cancel of retryTimers.values()) cancel();
  retryTimers.clear();
  for (const tex of loaded.values()) tex.dispose();
  loaded.clear();
  gpuTextureStats.residentBytes = 0;
  gpuTextureStats.residentTextures = 0;
  requested.clear();
  pending.clear();
  loader?.dispose();
  failures.clear();
  loader = null;
  started = false;
  decoderProfile = undefined;
  unavailable = false;
  disposing = true;
  try {
    notifyKtx2Change(true);
  } finally {
    disposing = false;
  }
}
