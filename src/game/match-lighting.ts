import type { TimeOfDay, Weather } from "./matchday";

/** Presentation only: overcast daylight and stadium floodlights use the same
 * existing sources, with no extra lights, shadow maps or simulation state. */
export function matchLighting(time: TimeOfDay, weather: Weather, low: boolean) {
  const snow = weather === "neve";
  const cloud = weather === "chuva" || snow;
  const night = time === "noite",
    sunset = time === "entardecer",
    day = time === "dia";
  const sky = night
    ? cloud
      ? "#07101a"
      : "#050a14"
    : cloud
      ? sunset
        ? "#56616c"
        : weather === "neve"
          ? "#9aa8b4"
          : "#708895"
      : sunset
        ? "#63566b"
        : "#8fbfe8";
  const keyColor = night ? "#eaf2ff" : cloud ? "#e4edf3" : sunset ? "#ffd8ab" : "#fff6e0";
  const key = night ? 1.72 : sunset ? 1.92 : 2.04;
  // The low tier has neither the reflected environment nor the final grade, so
  // the same lamps left its pitch at half the brightness of the other tiers.
  const lowGain = low ? (night ? 1.75 : sunset ? 2.6 : 2.2) : 1;
  return {
    sky,
    keyColor,
    keyIntensity: key * 1.08 * (cloud && !night ? 0.64 : 1) * (low ? 1.4 : 1),
    keyPosition: (night ? [45, 42, 32] : sunset ? [64, 21, 58] : [52, 47, 68]) as [
      number,
      number,
      number,
    ],
    fillIntensity: night ? (cloud ? 0.4 : 0.31) : cloud ? 0.62 : 0.43,
    ambientIntensity: (low ? (day ? 0.38 : 0.26) : day ? 0.1 : 0.055) * lowGain,
    hemiIntensity: low
      ? (night ? (cloud ? 0.46 : 0.38) : cloud ? 0.78 : sunset ? 0.52 : 0.64) * lowGain
      : night
        ? cloud
          ? 0.29
          : 0.23
        : cloud
          ? 0.5
          : sunset
            ? 0.42
            : 0.3,
    hemiColor: night ? "#a9c9ef" : cloud ? "#c5d5e0" : sunset ? "#a8bce0" : "#dde9f0",
    // Snow bounces more neutral blue light under the athletes than wet grass.
    // Retain the existing hemisphere light and floodlight count.
    groundColor: snow
      ? night
        ? "#182d3e"
        : "#50636e"
      : night
        ? "#08131a"
        : cloud
          ? "#203027"
          : "#243d2b",
    environmentKey: night
      ? cloud
        ? 1.18
        : 1.05
      : cloud
        ? 1.55
        : sunset
          ? 1.45
          : low
            ? 1.38
            : 1.44,
    fogNear: snow ? (night ? 55 : 72) : night ? (cloud ? 78 : 80) : cloud ? 82 : sunset ? 95 : 120,
    fogFar: snow
      ? night
        ? 165
        : 220
      : night
        ? cloud
          ? 225
          : 230
        : cloud
          ? 245
          : sunset
            ? 270
            : 330,
  };
}
