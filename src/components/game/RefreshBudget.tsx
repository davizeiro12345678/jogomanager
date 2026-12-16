import { addAfterEffect, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { HighRefreshGovernor, type MatchPressure } from "@/game/high-refresh";

interface TimerExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}
/** At most one non-blocking query pending per renderer. Never force a GPU readback. */
export function RefreshBudget({
  paused,
  onChange,
}: {
  paused: boolean;
  onChange: (next: MatchPressure) => void;
}) {
  const renderer = useThree((s) => s.gl);
  const governor = useMemo(() => new HighRefreshGovernor(), []);
  useEffect(() => onChange(governor.state), [governor, onChange]);
  const begin = useRef<(() => number | undefined) | null>(null);
  const resume = useRef(true);
  useEffect(() => {
    const reset = () => {
      governor.resetWindow();
      resume.current = true;
    };
    reset();
    document.addEventListener("visibilitychange", reset);
    const gl =
      "isWebGLRenderer" in renderer && renderer.isWebGLRenderer
        ? (renderer.getContext() as WebGL2RenderingContext)
        : null;
    const ext = gl?.getExtension("EXT_disjoint_timer_query_webgl2") as TimerExt | null;
    let dispose = () => {};
    if (gl && ext && !paused) {
      let pending: WebGLQuery | null = null,
        active = false,
        count = 0;
      const finish = () => {
        if (active) {
          if (!gl.isContextLost()) gl.endQuery(ext.TIME_ELAPSED_EXT);
          active = false;
        }
      };
      const stop = addAfterEffect(finish);
      begin.current = () => {
        if (++count % 10 || active || gl.isContextLost()) return;
        let measured: number | undefined;
        const invalid = gl.getParameter(ext.GPU_DISJOINT_EXT);
        if (pending) {
          if (!invalid && !gl.getQueryParameter(pending, gl.QUERY_RESULT_AVAILABLE)) return;
          if (!invalid) measured = gl.getQueryParameter(pending, gl.QUERY_RESULT) / 1e6;
          gl.deleteQuery(pending);
          pending = null;
        }
        if (!invalid && !gl.getQuery(ext.TIME_ELAPSED_EXT, gl.CURRENT_QUERY)) {
          pending = gl.createQuery();
          if (pending) {
            gl.beginQuery(ext.TIME_ELAPSED_EXT, pending);
            active = true;
          }
        }
        return measured;
      };
      dispose = () => {
        stop();
        finish();
        if (pending) gl.deleteQuery(pending);
        begin.current = null;
      };
    }
    return () => {
      dispose();
      document.removeEventListener("visibilitychange", reset);
    };
  }, [renderer, governor, paused]);
  useFrame((_, dt) => {
    if (paused || document.hidden) return;
    if (resume.current) {
      resume.current = false;
      return;
    }
    const previous = governor.state;
    const next = governor.sample(dt, begin.current?.());
    if (previous !== next) onChange(next);
  }, -100);
  return null;
}
