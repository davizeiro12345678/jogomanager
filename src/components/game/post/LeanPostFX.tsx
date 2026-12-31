import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo } from "react";

import type { GradeMoment, GradeTime, GradeWeather } from "@/game/graphics/grade";
import { LeanPicture } from "./lean-picture";
import type { PostPreset } from "./presets";
import { useGradeLut } from "./use-grade-lut";

/**
 * Four samples draw thin roof lines better than the old edge filter did. Two
 * match it and save a shared video chip 1.6 ms more.
 */
const EDGE_SAMPLES = 4;

/**
 * The effects of the Média level in one drawing of the screen. Its output needs
 * the same programs as the full effect stack, so switching between the two in a
 * match builds nothing.
 */
export function LeanPostFX({
  preset,
  grading,
  antialias,
}: {
  preset: PostPreset;
  grading: { time: GradeTime; weather: GradeWeather; moment: GradeMoment };
  antialias: boolean;
}) {
  const gl = useThree((state) => state.gl);
  const grade = useGradeLut(grading.time, grading.weather, grading.moment);
  const samples = antialias ? EDGE_SAMPLES : 0;
  const floats = gl.extensions.has("EXT_color_buffer_float");
  const picture = useMemo(() => new LeanPicture({ samples, floats }), [samples, floats]);
  useEffect(() => () => picture.dispose(), [picture]);
  useLayoutEffect(() => {
    picture.look({
      bloom: Math.max(0.04, preset.bloom * 0.55),
      bloomThreshold: preset.bloomThreshold,
      vignette: preset.vignette * 0.7,
      grade,
    });
  }, [picture, preset, grade]);
  // A positive priority takes the drawing over from the canvas.
  useFrame(({ scene, camera }) => picture.render(gl, scene, camera), 1);
  return null;
}
