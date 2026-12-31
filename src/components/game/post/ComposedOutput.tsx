import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { HalfFloatType, WebGLRenderTarget } from "three";

import {
  prepareOnLiveContext,
  prepareOutput,
  setComposedTarget,
  setOutputHeld,
} from "@/game/composed-output";
import { createOutputSwitch } from "@/game/output-switch";

/** A positive priority takes over rendering, so the canvas draws nothing. */
function HeldFrames() {
  const gl = useThree((state) => state.gl);
  useLayoutEffect(() => {
    setOutputHeld(gl, true);
    return () => setOutputHeld(gl, false);
  }, [gl]);
  useFrame(() => {}, 1);
  return null;
}

/**
 * Mounts postprocessing once the scene's programs for its offscreen target are
 * ready, and removes it once the canvas ones are. Changing the output rebuilds
 * every material, and doing it on first use froze the match for seconds. A
 * match that has not drawn yet keeps its loading state meanwhile; a running one
 * keeps its current picture.
 *
 * The loaded module is handed over directly. React.lazy would need another
 * commit to reveal it, behind the athletes still being built.
 *
 * A cutscene also holds its first picture when it has no effects (`holdStart`),
 * and waits for the pieces of its set before preparing them (`settled`).
 */
export function ComposedOutput<Effects>({
  enabled,
  load,
  holdStart = false,
  settled,
  children,
}: {
  enabled: boolean;
  load: () => Promise<Effects>;
  holdStart?: boolean;
  settled?: Promise<unknown>;
  children: (effects: Effects) => ReactNode;
}) {
  const { gl, scene, camera, invalidate } = useThree();
  const [effects, setEffects] = useState<Effects | null>(null);
  const [held, setHeld] = useState(() => (enabled || holdStart) && gl.info.render.frame === 0);
  const [target] = useState(() => new WebGLRenderTarget(1, 1, { type: HalfFloatType }));
  const [output] = useState(() => {
    // The composer turns tone mapping off for the whole renderer while mounted.
    let canvasToneMapping = gl.toneMapping;
    const live = { scene, camera };
    return {
      live,
      restoreToneMapping: () => {
        gl.toneMapping = canvasToneMapping;
      },
      ...createOutputSwitch<Effects>(
        {
          load,
          prepare: async (kind, behindLoading, signal) => {
            if (behindLoading) await settled;
            if (signal.aborted) return;
            await prepareOnLiveContext(gl.getContext(), gl.domElement, signal, () =>
              prepareOutput(gl, live.scene, live.camera, signal, {
                held: behindLoading,
                ...(kind === "canvas"
                  ? { output: { target: null, toneMapping: canvasToneMapping } }
                  : {}),
              }),
            );
          },
          compose: (composed) => setComposedTarget(gl, composed ? target : null),
          show: (module) => {
            if (module) canvasToneMapping = gl.toneMapping;
            setEffects(() => module);
            setHeld(false);
          },
          release: () => setHeld(false),
        },
        held,
        holdStart,
      ),
    };
  });
  useEffect(() => {
    const abort = new AbortController();
    Object.assign(output.live, { scene, camera });
    void output.set(enabled, abort.signal);
    return () => abort.abort();
  }, [output, enabled, scene, camera]);
  useEffect(
    () => () => {
      setComposedTarget(gl, null);
      target.dispose();
    },
    [gl, target],
  );
  // The composer restores tone mapping in a passive effect, after it has already
  // handed drawing back. A frame in between would rebuild every material for a
  // state nothing prepared, so restore it in the same commit.
  useLayoutEffect(() => {
    if (!effects) return undefined;
    return output.restoreToneMapping;
  }, [effects, output]);
  // A paused match draws on demand, and nothing else asks for its first frame.
  useEffect(() => {
    if (!held) invalidate();
  }, [held, effects, invalidate]);
  if (effects) return children(effects);
  return held ? <HeldFrames /> : null;
}
