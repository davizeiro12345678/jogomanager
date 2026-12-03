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
    expect(colors.filter((value) => value === "#d22a35").length).toBeGreaterThanOrEqual(3);
    expect(colors.filter((value) => value === "#168345").length).toBeGreaterThanOrEqual(2);
    expect(
      colors.filter((value) => value !== "#d22a35" && value !== "#168345").length,
    ).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < colors.length - 2; i += 1) {
      expect([colors[i], colors[i + 1], colors[i + 2]].every((v) => v === colors[i])).toBe(false);
    }
  });
});
