import { describe, expect, it } from "vitest";
import { roofPitchShade } from "./broadcast-surface";
import { matchLighting } from "./match-lighting";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { sunwardEdge } from "./stadium-structure";

describe("weather motivated match lighting", () => {
  it("replaces direct daylight with diffuse sky fill in rain without changing night floodlights", () => {
    const dry = matchLighting("dia", "seco", false),
      rain = matchLighting("dia", "chuva", false);
    expect(rain.keyIntensity).toBeLessThan(dry.keyIntensity);
    expect(rain.fillIntensity).toBeGreaterThan(dry.fillIntensity);
    expect(rain.hemiIntensity).toBeGreaterThan(dry.hemiIntensity);
    expect(rain.fogFar).toBeLessThan(dry.fogFar);
    expect(matchLighting("noite", "chuva", false).keyIntensity).toBe(
      matchLighting("noite", "seco", false).keyIntensity,
    );
  });
  it("keeps a damp sunny pitch distinct from active rain and retains low quality fill", () => {
    expect(matchLighting("dia", "molhado", false)).toEqual(matchLighting("dia", "seco", false));
    expect(matchLighting("dia", "chuva", true).hemiIntensity).toBeGreaterThan(
      matchLighting("dia", "chuva", false).hemiIntensity,
    );
    expect(matchLighting("entardecer", "seco", false).keyPosition[1]).toBeLessThan(
      matchLighting("dia", "seco", false).keyPosition[1],
    );
  });
});

it("preserves floodlight strength at night while separating storm fill and wet reflection", () => {
  const dry = matchLighting("noite", "seco", false);
  const rain = matchLighting("noite", "chuva", false);
  expect(rain.keyIntensity).toBe(dry.keyIntensity);
  expect(rain.fillIntensity).toBeGreaterThan(dry.fillIntensity);
  expect(rain.hemiIntensity).toBeGreaterThan(dry.hemiIntensity);
  expect(rain.environmentKey).toBeGreaterThan(dry.environmentKey);
  expect(rain.fogFar).toBeLessThan(dry.fogFar);
});

it("makes up for the missing environment on the low tier without dimming the others", () => {
  for (const time of ["dia", "entardecer", "noite"] as const) {
    const low = matchLighting(time, "seco", true);
    const full = matchLighting(time, "seco", false);
    expect(low.ambientIntensity + low.hemiIntensity).toBeGreaterThan(
      (full.ambientIntensity + full.hemiIntensity) * 3,
    );
    expect(low.keyIntensity).toBeGreaterThan(full.keyIntensity);
    expect(low.sky).toBe(full.sky);
  }
});

it("uses a cooler reflected ground fill in snow without adding light sources", () => {
  for (const time of ["dia", "noite", "entardecer"] as const) {
    const rain = matchLighting(time, "chuva", false);
    const snow = matchLighting(time, "neve", false);
    expect(snow.groundColor).not.toBe(rain.groundColor);
    expect(snow.keyIntensity).toBe(rain.keyIntensity);
    expect(snow.keyPosition).toEqual(rain.keyPosition);
    expect(snow.fogFar).toBeLessThan(rain.fogFar);
  }
});

it("lets cloud soften the shadow of the stands but never the floodlit one", () => {
  for (const weather of ["chuva", "neve"] as const) {
    expect(matchLighting("dia", weather, false).shadowStrength).toBeLessThan(0.5);
    expect(matchLighting("entardecer", weather, false).shadowStrength).toBeLessThan(0.5);
    expect(matchLighting("noite", weather, false).shadowStrength).toBe(1);
  }
  expect(matchLighting("dia", "molhado", false).shadowStrength).toBe(1);
});

it("gives the low tier the light its missing reflections would add, in every weather", () => {
  /** Light that reaches flat grass; the fill lamp stands at a fixed angle. */
  const pitch = (light: ReturnType<typeof matchLighting>) =>
    light.keyIntensity * (light.keyPosition[1] / Math.hypot(...light.keyPosition)) +
    light.fillIntensity * (48 / Math.hypot(55, 48, 35)) +
    light.hemiIntensity +
    light.ambientIntensity;
  for (const time of ["dia", "entardecer", "noite"] as const)
    for (const weather of ["seco", "molhado", "chuva", "neve"] as const) {
      const ratio =
        pitch(matchLighting(time, weather, true)) / pitch(matchLighting(time, weather, false));
      expect(ratio, `${time} ${weather}`).toBeGreaterThan(1.25);
      expect(ratio, `${time} ${weather}`).toBeLessThan(1.65);
    }
});

it("lays the shade of the stands by the sun, fainter at dusk and almost none under cloud", () => {
  const shade = (time: "dia" | "entardecer" | "noite", weather: "seco" | "chuva" | "neve") =>
    matchLighting(time, weather, false).standShade;
  expect(shade("dia", "seco")).toBe(1);
  expect(shade("entardecer", "seco")).toBeLessThan(shade("dia", "seco"));
  expect(shade("entardecer", "seco")).toBeGreaterThan(0.6);
  for (const weather of ["chuva", "neve"] as const) {
    expect(shade("dia", weather)).toBeLessThan(0.4);
    expect(shade("dia", weather)).toBeGreaterThan(0);
  }
  // Four floodlights leave no single side in the dark.
  expect(shade("noite", "seco")).toBe(0);
});

it("leaves more than half of a dusk pitch in the sun behind the tallest stands", () => {
  const { keyPosition } = matchLighting("entardecer", "seco", false);
  /** Share of a side of the pitch that is left inwards of the shade. */
  const lit = (edge: number, half: number) => Math.min(1, (edge + half) / (half * 2));
  // Thirteen rings, the cinema preset, are the most that any budget draws.
  for (const covered of [true, false])
    for (const rings of [4, 7, 9, 11, 13]) {
      const shade = roofPitchShade(keyPosition, sunwardEdge(rings, covered, true, true), 1);
      const share = lit(shade.edgeX, FIELD_X) * lit(shade.edgeZ, FIELD_Z);
      expect(share, `${rings} ${covered}`).toBeGreaterThan(0.5);
    }
});

it("keeps daylight IBL restrained and preserves diffuse shadow fill", () => {
  const day = matchLighting("dia", "seco", false);
  expect(day.environmentKey).toBeLessThanOrEqual(1.65);
  expect(day.fillIntensity).toBeGreaterThanOrEqual(0.43);
  expect(day.groundColor).not.toBe("#102c1d");
  expect(day.keyIntensity).toBeGreaterThan(day.fillIntensity);
});
