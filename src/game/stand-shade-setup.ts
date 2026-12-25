import { roofPitchShade } from "./broadcast-surface";
import { matchLighting } from "./match-lighting";
import type { TimeOfDay, Weather } from "./matchday";
import type { SunwardEdge } from "./stadium-structure";
import { standShadeUniforms } from "./stand-shade";

// Apart from the materials: a scene draws them without a stadium or its rules.

const OPEN: SunwardEdge = { x: 0, y: 0, z: 0, turn: 0 };

/** Call when the light or the stadium changes; without an `edge` there is no shade. */
export function setStandShade(
  edge?: SunwardEdge,
  time: TimeOfDay = "noite",
  weather: Weather = "seco",
): void {
  const { keyPosition, standShade } = matchLighting(time, weather, false);
  const shade = roofPitchShade(keyPosition, edge ?? OPEN, edge ? standShade : 0);
  const [x, y, z] = keyPosition;
  standShadeUniforms.standEdge.value.set(shade.edgeX, shade.edgeZ, shade.sideX, shade.sideZ);
  standShadeUniforms.standSun.value.set(x / y, z / y, shade.strength, shade.turn);
}
