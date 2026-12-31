import { describe, expect, it } from "vitest";
import { crowdBackdropShirt } from "./stadium-visual-calibration";

const rows = 20;
const columns = 86;
const palette = ["neutral-1", "neutral-2", "neutral-3", "neutral-4", "neutral-5"] as const;
const shirt = (row: number, col: number) =>
  crowdBackdropShirt(row, col, columns, "home", "away", palette);

const occurrences = (value: string, lo: number, hi: number) =>
  Array.from({ length: rows }, (_, row) =>
    Array.from({ length: hi - lo }, (_, offset) => shirt(row, lo + offset)),
  )
    .flat()
    .filter((color) => color === value).length;

describe("distant crowd backdrop", () => {
  it("preserves deterministic home, away and neutral regions without solid shirt bars", () => {
    expect(occurrences("home", 0, 14)).toBeGreaterThan(0.7 * 14 * rows);
    expect(occurrences("home", 0, 14)).toBeLessThan(0.95 * 14 * rows);
    expect(occurrences("away", 77, 86)).toBeGreaterThan(0.7 * 9 * rows);
    expect(occurrences("away", 77, 86)).toBeLessThan(0.95 * 9 * rows);
    expect(occurrences("home", 34, 62)).toBe(0);
    expect(occurrences("away", 34, 62)).toBe(0);
    const first = Array.from({ length: columns }, (_, col) => shirt(2, col));
    const next = Array.from({ length: columns }, (_, col) => shirt(3, col));
    expect(first).toEqual(Array.from({ length: columns }, (_, col) => shirt(2, col)));
    expect(first).not.toEqual(next);
  });

  it("mixes club and neutral colors across both edges of each authored transition", () => {
    for (const [boundary, team] of [
      [0.3, "home"],
      [0.82, "away"],
    ] as const) {
      const col = Math.floor(columns * boundary);
      for (const at of [col - 1, col + 1]) {
        const teams = occurrences(team, at, at + 1);
        expect(teams).toBeGreaterThan(0);
        expect(teams).toBeLessThan(rows);
      }
    }
  });
});
