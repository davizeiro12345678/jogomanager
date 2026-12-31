import type { Camera, Object3D, Scene } from "three";

import { compileForOutput } from "./composed-output";

export interface ProgramRenderer {
  compileAsync?:
    ((object: Object3D, camera: Camera, targetScene?: Scene) => Promise<unknown>) | undefined;
}

export type ProgramPreparation = "ready" | "cancelled" | "unsupported";

export async function promoteScenePrograms(
  renderer: ProgramRenderer,
  object: Object3D,
  camera: Camera,
  signal: AbortSignal,
  targetScene: Scene,
): Promise<ProgramPreparation | "failed" | "timed-out"> {
  const lifetime = new AbortController();
  const cancel = () => lifetime.abort();
  signal.addEventListener("abort", cancel, { once: true });
  if (signal.aborted) cancel();
  let timedOut = false;
  const deadline = setTimeout(() => {
    timedOut = true;
    cancel();
  }, 2500);
  try {
    let status: ProgramPreparation | "failed" | "timed-out";
    try {
      status = await prepareScenePrograms(renderer, object, camera, lifetime.signal, targetScene);
    } catch {
      status = "failed";
    }
    if (signal.aborted) return "cancelled";
    if (timedOut) status = "timed-out";
    if (status !== "cancelled") object.visible = true;
    return status;
  } finally {
    clearTimeout(deadline);
    signal.removeEventListener("abort", cancel);
  }
}

interface Compilation {
  object: Object3D;
  camera: Camera;
  targetScene: Scene;
  consumers: number;
  result: Promise<ProgramPreparation>;
}

interface RendererGeneration {
  lifetime: AbortController;
  jobs: Set<Compilation>;
}

const generations = new WeakMap<ProgramRenderer, RendererGeneration>();
const warmedArchetypes = new WeakMap<ProgramRenderer, Set<string>>();

export function isSceneArchetypeWarmed(renderer: ProgramRenderer, key: string): boolean {
  return warmedArchetypes.get(renderer)?.has(key) ?? false;
}

export function markSceneArchetypeWarmed(renderer: ProgramRenderer, key: string): void {
  let set = warmedArchetypes.get(renderer);
  if (!set) {
    set = new Set<string>();
    warmedArchetypes.set(renderer, set);
  }
  set.add(key);
}

/** Context loss invalidates pending promotions, never resources owned by Canvas. */
export function invalidateScenePrograms(renderer: ProgramRenderer): void {
  generations.get(renderer)?.lifetime.abort();
  generations.delete(renderer);
  warmedArchetypes.delete(renderer);
}

function isInsideStaticBatchOrSkipped(node: Object3D): boolean {
  let cur: Object3D | null = node.parent;
  while (cur) {
    if (cur.userData?.["staticBatch"] || cur.userData?.["skipSceneWarmup"] === true) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Compile hidden scene meshes (close grass chunks, rain/ball spray, sprint
 * marks, goal flashes) asynchronously during warmup so entering closeups or
 * weather/goal moments never stalls mid-match.
 */
export async function warmupScenePrograms(
  renderer: ProgramRenderer,
  scene: Scene,
  camera: Camera,
  signal: AbortSignal,
): Promise<ProgramPreparation | "failed"> {
  if (signal.aborted) return "cancelled";
  if (!renderer.compileAsync) return "unsupported";
  const seenMaterials = new Set<unknown>();
  scene.traverseVisible((node) => {
    const mat = (node as { material?: unknown }).material;
    if (!mat) return;
    if (Array.isArray(mat)) {
      for (const m of mat) seenMaterials.add(m);
    } else {
      seenMaterials.add(mat);
    }
  });
  const hidden: Object3D[] = [];
  scene.traverse((node) => {
    if (node === scene || node.visible) return;
    if (node.userData?.["skipSceneWarmup"] === true) return;
    if (node.userData?.["staticBatchGenerated"] === true) return;
    if (isInsideStaticBatchOrSkipped(node)) return;
    const mat = (node as { material?: unknown }).material;
    if (mat) {
      const list = Array.isArray(mat) ? mat : [mat];
      let hasUnseen = false;
      for (const m of list) {
        if (!seenMaterials.has(m)) {
          seenMaterials.add(m);
          hasUnseen = true;
        }
      }
      if (!hasUnseen) return;
    }
    hidden.push(node);
  });
  if (hidden.length === 0) return "ready";
  let pending: Promise<unknown>;
  try {
    for (const node of hidden) node.visible = true;
    pending = compileForOutput(renderer, () => renderer.compileAsync!(scene, camera, scene));
  } catch {
    return "failed";
  } finally {
    for (const node of hidden) node.visible = false;
  }
  try {
    await pending;
    return signal.aborted ? "cancelled" : "ready";
  } catch {
    return "failed";
  }
}

export function prepareScenePrograms(
  renderer: ProgramRenderer,
  object: Object3D,
  camera: Camera,
  signal: AbortSignal,
  targetScene: Scene,
): Promise<ProgramPreparation> {
  if (signal.aborted) return Promise.resolve("cancelled");
  if (!renderer.compileAsync) return Promise.resolve("unsupported");
  let generation = generations.get(renderer);
  if (!generation) {
    generation = { lifetime: new AbortController(), jobs: new Set() };
    generations.set(renderer, generation);
  }
  const current = generation;
  let job = [...current.jobs].find(
    (entry) =>
      entry.object === object && entry.camera === camera && entry.targetScene === targetScene,
  );
  if (!job) {
    const compilation: Compilation = {
      object,
      camera,
      targetScene,
      consumers: 0,
      result: Promise.resolve("cancelled"),
    };
    // Give immediately cancelled/unmounted consumers a chance to withdraw before
    // submitting driver work. Three cannot cancel a submitted compilation.
    compilation.result = Promise.resolve()
      .then(async (): Promise<ProgramPreparation> => {
        if (current.lifetime.signal.aborted || compilation.consumers === 0) return "cancelled";
        // Three traverses visible descendants when collecting shader programs.
        // The hero remains hidden for actual renders, but must be visible during
        // the synchronous compileAsync submission so its materials are visited.
        // Restore visibility BEFORE awaiting GPU completion to avoid flashing.
        const wasVisible = object.visible;
        let pending: Promise<unknown>;
        try {
          object.visible = true;
          pending = compileForOutput(renderer, () =>
            renderer.compileAsync!(object, camera, targetScene),
          );
        } finally {
          object.visible = wasVisible;
        }
        await pending;
        return current.lifetime.signal.aborted ? "cancelled" : "ready";
      })
      .finally(() => current.jobs.delete(compilation));
    current.jobs.add(compilation);
    job = compilation;
  }
  const shared = job;
  shared.consumers++;
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      settled = true;
      shared.consumers--;
      signal.removeEventListener("abort", cancelled);
      current.lifetime.signal.removeEventListener("abort", cancelled);
    };
    const cancelled = () => {
      if (settled) return;
      cleanup();
      resolve("cancelled");
    };
    signal.addEventListener("abort", cancelled, { once: true });
    current.lifetime.signal.addEventListener("abort", cancelled, { once: true });
    shared.result.then(
      (status) => {
        if (settled) return;
        cleanup();
        resolve(signal.aborted || current.lifetime.signal.aborted ? "cancelled" : status);
      },
      (error: unknown) => {
        if (settled) return;
        cleanup();
        reject(error);
      },
    );
  });
}
