import * as THREE from "three";
import { acquirePresentationLanes } from "@/game/presentation-lanes";
import { buildTurfTile } from "@/game/turf-tile";

const SIZE = 512;

function tileTexture(data: Uint8Array, size: number) {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  texture.name = "turf-tile";
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

/** Mid-grey is "no detail" for every channel the shaders read. */
export const NEUTRAL_TURF_TILE = tileTexture(new Uint8Array([128, 128, 128, 128]), 1);

let ready: THREE.DataTexture | null = null;
let owners = 0;
let cancel: (() => void) | null = null;
const listeners = new Set<(tile: THREE.Texture) => void>();

function start() {
  const controller = new AbortController();
  let worker: Worker | null = null;
  let release: (() => void) | null = null;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timeout);
    controller.abort();
    if (worker) worker.onmessage = worker.onerror = null;
    worker?.terminate();
    worker = null;
    release?.();
    release = null;
    cancel = null;
  };
  const finish = (bytes: Uint8Array) => {
    stop();
    ready = tileTexture(bytes, SIZE);
    for (const listener of listeners) listener(ready);
  };
  const fallback = () => finish(buildTurfTile(SIZE));
  cancel = stop;
  void acquirePresentationLanes(1, controller.signal).then((lease) => {
    if (controller.signal.aborted) {
      lease?.();
      return;
    }
    release = lease;
    // Small machines get no lane. One short worker still beats 100 ms of
    // frozen page, so only a browser without workers builds it here.
    if (typeof Worker === "undefined") {
      fallback();
      return;
    }
    try {
      worker = new Worker(new URL("../../../../game/turf-tile.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onerror = fallback;
      worker.onmessage = ({ data }: MessageEvent<Uint8Array>) => {
        if (data instanceof Uint8Array && data.length === SIZE * SIZE * 4) finish(data);
        else fallback();
      };
      timeout = setTimeout(fallback, 8_000);
      worker.postMessage({ size: SIZE });
    } catch {
      fallback();
    }
  });
}

/**
 * Shared by every pitch in the session. The builder runs once, in a worker
 * unless the browser refuses one; the last release frees the GPU copy and keeps the pixels for the next match.
 */
export function retainTurfTile(onReady: (tile: THREE.Texture) => void): () => void {
  owners += 1;
  listeners.add(onReady);
  if (ready) onReady(ready);
  else if (!cancel) start();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    owners -= 1;
    listeners.delete(onReady);
    if (owners > 0) return;
    cancel?.();
    ready?.dispose();
  };
}
