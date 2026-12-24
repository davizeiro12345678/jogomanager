import { describe, expect, it } from "vitest";
import { stadiumSeatPalette, STADIUM_SEATS_PER_TILE } from "./stadium-seat-palette";

describe("broadcast grandstand seat palette", () => {
  it("uses a wider deterministic tile instead of repeating the same eight vivid seats", () => {
    const colors = stadiumSeatPalette("#d22a35", "#168345");
    expect(colors).toHaveLength(STADIUM_SEATS_PER_TILE);
    expect(STADIUM_SEATS_PER_TILE).toBeGreaterThanOrEqual(16);
    expect(colors).toEqual(stadiumSeatPalette("#d22a35", "#168345"));
    expect(colors.slice(0, 8)).not.toEqual(colors.slice(8, 16));
  });

  it("retains club identity while mixing neutral seats to reduce saturated color blocks", () => {
    const colors = stadiumSeatPalette("#d22a35", "#168345");
    const rgb = (value: string) =>
      [1, 3, 5].map((at) => Number.parseInt(value.slice(at, at + 2), 16)) as [
        number,
        number,
        number,
      ];
    const home = colors.filter((value) => rgb(value)[0] > rgb(value)[1] * 1.8);
    const away = colors.filter((value) => rgb(value)[1] > rgb(value)[0] * 1.25);
    expect(home.length).toBeGreaterThanOrEqual(3);
    expect(away.length).toBeGreaterThanOrEqual(2);
    expect(colors.length - home.length - away.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < colors.length - 2; i += 1) {
      expect([colors[i], colors[i + 1], colors[i + 2]].every((v) => v === colors[i])).toBe(false);
    }
  });

  it("weathers the plastic below the raw kit saturation and passes unknown formats through", () => {
    const spread = (value: string) => {
      const c = [1, 3, 5].map((at) => Number.parseInt(value.slice(at, at + 2), 16));
      return Math.max(...c) - Math.min(...c);
    };
    expect(spread(stadiumSeatPalette("#d22a35", "#168345")[0]!)).toBeLessThan(spread("#d22a35"));
    expect(stadiumSeatPalette("red", "#168345")[0]).toBe("red");
  });
});
