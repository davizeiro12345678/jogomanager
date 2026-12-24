import { expect, it } from "vitest";
import * as THREE from "three";
import { advanceWeather, createWeatherMaterial } from "./weather-material";
import { weatherWindDrift } from "./weather-wind-direction";

it.each([true, false])("carries every particle along the match wind for rain=%s", (rain) => {
  const { material, uniforms } = createWeatherMaterial(rain);
  const fall = uniforms.skyFall.value;
  const travel = uniforms.skyTravel.value;
  const wind = weatherWindDrift(1, { x: -3, z: 4, strength01: 1 });
  let last = travel.clone();
  for (let frame = 0; frame < 1800; frame++) {
    advanceWeather(uniforms, rain, wind.x, wind.z, 1 / 60);
    // Gusts change the lean, never the heading, and nothing falls upwards.
    expect(fall.x / fall.z).toBeCloseTo(-3 / 4, 5);
    expect(fall.y).toBeLessThan(0);
    expect(fall.length()).toBeCloseTo(1, 6);
    expect(travel.x).toBeLessThan(last.x);
    expect(travel.y).toBeLessThan(last.y);
    last = travel.clone();
  }
  expect(travel.w).toBeCloseTo(30, 4);
  material.dispose();
});

it("falls straight down in still air and keeps the same objects bound to the program", () => {
  const { material, uniforms } = createWeatherMaterial(true);
  const { skyFall, skyTravel } = uniforms;
  const [fall, travel] = [skyFall.value, skyTravel.value];
  advanceWeather(uniforms, true, 0, 0, 0.02);
  expect(fall.toArray().map(Math.abs)).toEqual([0, 1, 0]);
  expect(skyFall.value).toBe(fall);
  expect(skyTravel.value).toBe(travel);
  expect(material.uniforms["skyFall"]).toBe(skyFall);
  material.dispose();
});

it("draws curtain and splashes in one see-through program that never writes depth", () => {
  const rain = createWeatherMaterial(true).material;
  const snow = createWeatherMaterial(false).material;
  expect(rain.defines).toHaveProperty("RAIN");
  expect(snow.defines).not.toHaveProperty("RAIN");
  for (const material of [rain, snow]) {
    expect(material).toBeInstanceOf(THREE.ShaderMaterial);
    expect(material.transparent).toBe(true);
    expect(material.depthWrite).toBe(false);
    // Low presets draw straight to the canvas, without the post chain.
    expect(material.fragmentShader).toContain("#include <colorspace_fragment>");
    // A seed interpolated across the quad drew dotted streaks.
    expect(material.vertexShader).toContain("flat varying vec3 vShape");
    expect(material.fragmentShader).toContain("flat varying vec3 vShape");
    material.dispose();
  }
  // A raised camera lifts the small boxes off the ground: their floor is then
  // in frame, and a drop that wrapped there at full strength blinked out.
  for (const { vertexShader } of [rain, snow]) {
    expect(vertexShader).toContain("-rim.y * smoothstep(1.0, 1.15, centre.y / span.y)");
    expect(vertexShader).toMatch(/smoothstep\(0\.78, 1\.0, max\(rim\.x, max\(rim\.y, rim\.z\)\)\)/);
  }
  // Coverage below zero would subtract light and print dark squares.
  expect(rain.fragmentShader).toContain("cover = max(0.0, max(");
});
