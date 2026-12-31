import { addAfterEffect, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { createWebGL2GpuTimer, type GpuFrameTimer } from "@/game/gpu-timer";

const samples = new WeakMap<object, { available: boolean; ms: number | null }>();
export const gpuFrameSample = (renderer: object) => samples.get(renderer);
export function useGpuFrameTimer(enabled: boolean) {
  const renderer = useThree((s) => s.gl);
  const sample = useRef<(() => number | null) | null>(null);
  useEffect(() => {
    if (!enabled || !("isWebGLRenderer" in renderer) || !renderer.isWebGLRenderer) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    let timer: GpuFrameTimer = createWebGL2GpuTimer(gl);
    const data = { available: timer.available, ms: null as number | null };
    samples.set(renderer, data);
    let count = 0;
    const end = addAfterEffect(() => timer.end());
    const reset = () => {
      timer.dispose();
      timer = createWebGL2GpuTimer(gl);
      data.ms = null;
      data.available = timer.available;
      count = 0;
    };
    const canvas = gl.canvas;
    canvas.addEventListener("webglcontextrestored", reset);
    sample.current = () => {
      data.ms = null;
      if (!data.available || gl.isContextLost() || ++count % 8) return null;
      data.ms = timer.pollMs();
      timer.begin();
      return data.ms;
    };
    return () => {
      end();
      timer.dispose();
      sample.current = null;
      samples.delete(renderer);
      canvas.removeEventListener("webglcontextrestored", reset);
    };
  }, [enabled, renderer]);
  return sample;
}
