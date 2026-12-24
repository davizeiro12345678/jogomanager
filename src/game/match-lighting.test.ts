import { describe, expect, it } from "vitest";
import { matchLighting } from "./match-lighting";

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

it("keeps daylight IBL restrained and preserves diffuse shadow fill", () => {
  const day = matchLighting("dia", "seco", false);
  expect(day.environmentKey).toBeLessThanOrEqual(1.65);
  expect(day.fillIntensity).toBeGreaterThanOrEqual(0.43);
  expect(day.groundColor).not.toBe("#102c1d");
  expect(day.keyIntensity).toBeGreaterThan(day.fillIntensity);
});
