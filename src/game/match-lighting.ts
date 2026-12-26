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
  const keyColor = night ? "#eaf2ff" : cloud ? "#e4edf3" : sunset ? "#ffcf9a" : "#fff3dc";
  // The film curve needs a real distance between sun and shade: a key this strong
  // over a modest sky is what keeps the lit pitch vivid and the shadows legible.
  const key = night ? 3 : cloud ? 2.2 : sunset ? 4.4 : 5.5;
  // The low tier has neither the reflected environment nor the final grade, so
  // the same lamps left its pitch at half the brightness of the other tiers.
  const lowGain = low ? (night ? 1.75 : cloud ? 2.1 : sunset ? 2.6 : 1.5) : 1;
  return {
    sky,
    keyColor,
    keyIntensity: key * (low ? 1.04 : 1),
    // Cloud scatters the sun, so nothing marks the pitch much under it.
    shadowStrength: cloud && !night ? 0.3 : 1,
    // How much of the turf's shade tint the stands lay on the pitch. The tint
    // keeps about six tenths of the light; at dusk the sky holds a larger share of the total.
    standShade: night ? 0 : (sunset ? 0.8 : 1) * (cloud ? 0.3 : 1),
    // The sun stands more along the pitch than across it: behind the long stand
    // the same height would leave most of a roofed ground in the shade.
    keyPosition: (night ? [45, 42, 32] : sunset ? [76, 42, 38] : [60, 50, 52]) as [
      number,
      number,
      number,
    ],
    fillIntensity: night ? (cloud ? 0.4 : 0.31) : cloud ? 0.62 : sunset ? 1.15 : 0.6,
    ambientIntensity: (low ? (day ? 0.38 : 0.26) : day ? 0.1 : 0.055) * lowGain,
    hemiIntensity: low
      ? (night ? (cloud ? 0.46 : 0.38) : cloud ? 0.78 : sunset ? 0.52 : 0.64) * lowGain
      : night
        ? cloud
          ? 0.29
          : 0.23
        : cloud
          ? 0.95
          : sunset
            ? 0.6
            : 0.39,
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
