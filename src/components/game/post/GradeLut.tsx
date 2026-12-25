/**
 * Passe de correção de cor (LUT 3D).
 *
 * Feito à mão em vez de `wrapEffect` porque o `LUT3DEffect` precisa de uma
 * textura no construtor — o r3f não consegue recriá-lo com zero argumentos.
 * O efeito é montado uma vez; horário, clima e momento só trocam a tabela.
 */
import { createElement, useEffect, useLayoutEffect, useState } from "react";
import { BlendFunction, LUT3DEffect } from "postprocessing";

import {
  gradeLut,
  type GradeMoment,
  type GradeTime,
  type GradeWeather,
} from "@/game/graphics/grade";

const GOAL_MOMENTS: readonly GradeMoment[] = ["drama", "replay"];

export function GradeLut({
  time,
  weather,
  moment = "match",
}: {
  time: GradeTime;
  weather: GradeWeather;
  moment?: GradeMoment;
}) {
  const lut = gradeLut(time, weather, moment);
  const [effect] = useState(
    () =>
      new LUT3DEffect(lut, {
        blendFunction: BlendFunction.NORMAL,
        // interpolação tri-linear: a tetraédrica é mais precisa, porém exige
        // GLSL3 e derruba o quadro em drivers antigos. 24³ já interpola bem.
        tetrahedralInterpolation: false,
      }),
  );

  // Todas as tabelas têm o mesmo formato: trocar só a textura evita que o
  // efeito escreva de novo o texto do programa da imagem na hora do gol.
  useLayoutEffect(() => {
    effect.uniforms.get("lut")!.value = lut;
  }, [effect, lut]);
  useEffect(() => () => effect.dispose(), [effect]);
  // Calcular uma tabela custa vários milissegundos: as do gol ficam prontas antes.
  useEffect(() => {
    const timers = GOAL_MOMENTS.map((next, index) =>
      setTimeout(() => gradeLut(time, weather, next), 1000 + index * 200),
    );
    return () => timers.forEach(clearTimeout);
  }, [time, weather]);

  return createElement("primitive", { object: effect, dispose: null });
}

export default GradeLut;
