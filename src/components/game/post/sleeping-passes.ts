import type { EffectComposer, Pass } from "postprocessing";
import {
  Mesh,
  Scene,
  type Camera,
  type Material,
  type Object3D,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";

import { prepareOutput } from "@/game/composed-output";

/**
 * What a pass draws, one mesh per material, and the targets it draws into. It
 * runs the pass against a renderer that notes each draw instead of making it:
 * passes swap materials while they run, and some only settle their shaders on a
 * first run, so reading their fields would prepare the wrong programs. The
 * geometry comes along because a program is built for its attributes too.
 */
export function rehearse(
  pass: Pass,
  renderer: WebGLRenderer,
  composer: Pick<EffectComposer, "inputBuffer" | "outputBuffer">,
  matchScene: Scene,
): { draws: Mesh[]; targets: WebGLRenderTarget[] } {
  const draws = new Map<Material, Mesh>();
  const targets = new Set<WebGLRenderTarget>();
  const rehearsal = Object.assign(Object.create(renderer) as WebGLRenderer, {
    render: (drawn: Object3D) => {
      if (drawn === matchScene) return;
      drawn.traverse((node) => {
        const { geometry, material } = node as Mesh;
        for (const entry of material ? [material].flat() : [])
          if (!draws.has(entry)) draws.set(entry, new Mesh(geometry, entry));
      });
    },
    setRenderTarget: (target: WebGLRenderTarget | null) => {
      if (target) targets.add(target);
    },
    clear: () => {},
  });
  pass.render(rehearsal, composer.inputBuffer, composer.outputBuffer, 0, false);
  return { draws: [...draws.values()], targets: [...targets] };
}

/** Lets the match draw a frame between two pieces of preparation. */
const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 16));

type ProgramOf = { currentProgram?: { getUniforms: () => unknown } };

/**
 * Readies every pass that is mounted but switched off: its programs, the first
 * reading of their inputs and the memory of its targets. The first goal used to
 * do all of it in the frame it switched them on, and the match froze for half a
 * second. One piece per frame, it goes unnoticed in live play.
 */
export async function prepareSleepingPasses(
  renderer: WebGLRenderer,
  composer: EffectComposer,
  matchScene: Scene,
  camera: Camera,
  signal: AbortSignal,
): Promise<number> {
  let prepared = 0;
  for (const pass of composer.passes.filter((entry) => !entry.enabled)) {
    const { draws, targets } = rehearse(pass, renderer, composer, matchScene);
    for (const draw of draws) {
      // A pass draws from a scene of its own, without the match's lights.
      const stage = new Scene();
      stage.add(draw);
      if ((await prepareOutput(renderer, stage, camera, signal)) === "cancelled") return prepared;
      (renderer.properties.get(draw.material) as ProgramOf).currentProgram?.getUniforms();
      prepared++;
      await nextFrame();
    }
    for (const target of targets) {
      if (signal.aborted) return prepared;
      renderer.initRenderTarget(target);
      await nextFrame();
    }
  }
  // The composer copies the depth here only while a lens pass is awake.
  const { depthRenderTarget } = composer as unknown as {
    depthRenderTarget: WebGLRenderTarget | null;
  };
  if (depthRenderTarget && !signal.aborted) renderer.initRenderTarget(depthRenderTarget);
  return prepared;
}
