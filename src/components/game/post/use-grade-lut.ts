import { useEffect } from "react";

import {
  gradeLut,
  type GradeMoment,
  type GradeTime,
  type GradeWeather,
} from "@/game/graphics/grade";

const GOAL_MOMENTS: readonly GradeMoment[] = ["drama", "replay"];

/**
 * A tabela do momento. Calcular uma custa vários milissegundos: as do gol ficam
 * prontas antes.
 */
export function useGradeLut(time: GradeTime, weather: GradeWeather, moment: GradeMoment) {
  useEffect(() => {
    const timers = GOAL_MOMENTS.map((next, index) =>
      setTimeout(() => gradeLut(time, weather, next), 1000 + index * 200),
    );
    return () => timers.forEach(clearTimeout);
  }, [time, weather]);
  return gradeLut(time, weather, moment);
}
