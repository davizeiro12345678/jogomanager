import { roofPitchShade } from "./broadcast-surface";
import { matchLighting } from "./match-lighting";
import type { TimeOfDay, Weather } from "./matchday";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { standShadeUniforms } from "./stand-shade";

// Apart from the materials: a scene draws them without a stadium or its rules.

/** Call when the light or the stadium changes; without `time` there is no shade. */
export function setStandShade(time?: TimeOfDay, weather: Weather = "seco", rings = 14): void {
  const { keyPosition, standShade } = matchLighting(time ?? "noite", weather, false);
  const shade = roofPitchShade(keyPosition, [FIELD_X, FIELD_Z], rings, standShade);
  const [x, y, z] = keyPosition;
  standShadeUniforms.standEdge.value.set(shade.edgeX, shade.edgeZ, shade.sideX, shade.sideZ);
  standShadeUniforms.standSun.value.set(x / y, z / y, shade.strength);
}
