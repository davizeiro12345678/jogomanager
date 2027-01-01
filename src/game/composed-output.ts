import type { Camera, Mesh, Object3D, Scene, ToneMapping, WebGLRenderTarget } from "three";

/**
 * Three builds a different program for the same material when the picture goes
 * to the canvas (tone mapping and sRGB output) and when it goes to an offscreen
 * target (postprocessing). Programs prepared for one are useless for the other,
 * so every preparation has to know where the match is drawn.
 */
export type OutputRenderer = object & {
  compile: (object: Object3D, camera: Camera, targetScene?: Scene | null) => unknown;
  getRenderTarget?: () => WebGLRenderTarget | null;
  setRenderTarget?: (target: WebGLRenderTarget | null) => void;
  toneMapping?: ToneMapping;
  info?: { programs?: readonly unknown[] | null };
};

/** The renderer state that decides which program a material gets. */
export type OutputState = { target: WebGLRenderTarget | null; toneMapping: ToneMapping };

const composedTargets = new WeakMap<object, WebGLRenderTarget>();
const heldOutputs = new WeakSet<object>();

/** Declares that the scene is drawn into offscreen targets (null: the canvas). */
export function setComposedTarget(renderer: object, target: WebGLRenderTarget | null): void {
  if (target) composedTargets.set(renderer, target);
  else composedTargets.delete(renderer);
}

/** A held output draws nothing yet; the loading state stays on screen. */
export function setOutputHeld(renderer: object, held: boolean): void {
  if (held) heldOutputs.add(renderer);
  else heldOutputs.delete(renderer);
}

export function isOutputHeld(renderer: object): boolean {
  return heldOutputs.has(renderer);
}

/** Runs a synchronous program submission against the output the match uses. */
export function compileForOutput<T>(renderer: object, submit: () => T): T {
  const target = composedTargets.get(renderer);
  const output = renderer as Partial<OutputRenderer>;
  if (!target || !output.getRenderTarget || !output.setRenderTarget) return submit();
  const previous = output.getRenderTarget();
  output.setRenderTarget(target);
  try {
    return submit();
  } finally {
    output.setRenderTarget(previous);
  }
}

/** The same submission for an output other than the one in use. */
function compileForState<T>(renderer: OutputRenderer, state: OutputState, submit: () => T): T {
  const target = renderer.getRenderTarget?.() ?? null;
  const toneMapping = renderer.toneMapping;
  renderer.setRenderTarget?.(state.target);
  renderer.toneMapping = state.toneMapping;
  try {
    return submit();
  } finally {
    renderer.setRenderTarget?.(target);
    if (toneMapping !== undefined) renderer.toneMapping = toneMapping;
  }
}

/** Over a running match a slice has to fit next to a frame. */
const LIVE_SLICE_MS = 6;
const POLL_MS = 16;
/** A driver that answers this fast is reading its own cache. */
const CACHED_MS = 600;
/** A driver that never answers must not hold the picture. */
export const PREPARE_TIMEOUT_MS = 8000;

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Something drawn by hand into a target of its own, out of reach of the scene. */
export type SideDraw = Readonly<{ object: Object3D; target: WebGLRenderTarget | null }>;

/** The owner of a side drawing hangs it here, and it is prepared with the scene.
 * On first use its programs stopped the first picture of the match. */
export function setSideDraws(owner: Object3D, draws: readonly SideDraw[]): void {
  owner.userData["sideDraws"] = draws;
}

const sideDrawsOf = (object: Object3D) =>
  (object.userData["sideDraws"] ?? []) as readonly SideDraw[];

/** Submits the programs of side drawings. They see no light and no fog of the scene. */
export function compileSideDraws(
  renderer: OutputRenderer,
  draws: Iterable<SideDraw>,
  camera: Camera,
): void {
  if (!renderer.setRenderTarget) return;
  const output = renderer.getRenderTarget?.() ?? null;
  try {
    for (const { object, target } of draws) {
      renderer.setRenderTarget(target);
      renderer.compile(object, camera);
    }
  } finally {
    renderer.setRenderTarget(output);
  }
}

/** Three only asks a compiled object for its traversal, so a list can stand in
 * for a subtree. It reports no lights: those come from the target scene. */
function sliceOf(objects: readonly Object3D[]): Object3D {
  return {
    traverse: (visit: (object: Object3D) => void) => objects.forEach(visit),
    traverseVisible: () => {},
  } as unknown as Object3D;
}

/**
 * Submits every material and waits for the driver without blocking. Behind the
 * loading state the submission runs at once: every pause would queue it after
 * the frames that build the athletes. After a real compilation a second pass
 * covers what joined the scene meanwhile; cached programs do not need one.
 * Pieces that still have to join (`joining`) always get a pass of their own.
 */
export async function prepareOutput(
  renderer: OutputRenderer,
  scene: Scene,
  camera: Camera,
  signal: AbortSignal,
  {
    timeoutMs = PREPARE_TIMEOUT_MS,
    held = false,
    output,
    joining = () => false,
  }: {
    timeoutMs?: number;
    held?: boolean;
    output?: OutputState;
    joining?: () => boolean;
  } = {},
): Promise<"ready" | "timed-out" | "cancelled"> {
  const deadline = performance.now() + timeoutMs;
  const sliceMs = held ? Number.POSITIVE_INFINITY : LIVE_SLICE_MS;
  const interrupted = () =>
    signal.aborted ? "cancelled" : performance.now() >= deadline ? "timed-out" : null;
  for (let pass = 0, incomplete = true; incomplete; pass++) {
    // Asked before the pass: what joins during it may have missed it.
    const waited = joining();
    const queue: Object3D[] = [];
    scene.traverse((object) => {
      if ((object as Mesh).material) queue.push(object);
      if (pass === 0) compileSideDraws(renderer, sideDrawsOf(object), camera);
    });
    while (queue.length) {
      const started = performance.now();
      do {
        const slice = sliceOf(queue.splice(0, 8));
        const submit = () => renderer.compile(slice, camera, scene);
        if (output) compileForState(renderer, output, submit);
        else compileForOutput(renderer, submit);
      } while (queue.length && performance.now() - started < sliceMs);
      if (queue.length) await pause(0);
      const stop = interrupted();
      if (stop) return stop;
    }
    const submitted = performance.now();
    const programs = (renderer.info?.programs ?? []) as readonly { isReady?: () => boolean }[];
    while (programs.some((program) => program.isReady?.() === false)) {
      await pause(POLL_MS);
      const stop = interrupted();
      if (stop) return stop;
    }
    const cached = held && performance.now() - submitted < CACHED_MS;
    incomplete = waited || (pass === 0 && !cached);
    while (waited && joining()) {
      await pause(POLL_MS);
      const stop = interrupted();
      if (stop) return stop;
    }
  }
  return "ready";
}

export interface ContextCanvas {
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

/**
 * Prepares on a live context. The programs of a lost one are gone, and the
 * composer cannot even be created on it, so preparation starts over once the
 * browser gives the context back.
 */
export async function prepareOnLiveContext(
  context: { isContextLost: () => boolean },
  canvas: ContextCanvas,
  signal: AbortSignal,
  prepare: () => Promise<unknown>,
): Promise<void> {
  while (!signal.aborted) {
    try {
      await prepare();
    } catch (error) {
      if (!context.isContextLost()) throw error;
    }
    if (!context.isContextLost()) return;
    await new Promise<void>((resolve) => {
      const done = () => {
        canvas.removeEventListener("webglcontextrestored", done);
        signal.removeEventListener("abort", done);
        resolve();
      };
      canvas.addEventListener("webglcontextrestored", done);
      signal.addEventListener("abort", done);
      if (signal.aborted) done();
    });
  }
}
