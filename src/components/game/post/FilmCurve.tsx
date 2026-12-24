import { createElement, useEffect, useMemo } from "react";
import { BlendFunction, Effect } from "postprocessing";

/**
 * The composer turns the renderer's tone mapping off, so a composed match lost
 * both its film curve and the exposure chosen for each time of day. This reads
 * the same exposure, and runs after bloom and before the display-space grade.
 */
export function FilmCurve() {
  const effect = useMemo(
    () =>
      new Effect(
        "FilmCurve",
        `#include <tonemapping_pars_fragment>
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  outputColor = vec4(ACESFilmicToneMapping(inputColor.rgb), inputColor.a);
}`,
        { blendFunction: BlendFunction.NORMAL },
      ),
    [],
  );
  useEffect(() => () => effect.dispose(), [effect]);
  return createElement("primitive", { object: effect, dispose: null });
}
