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
  it("fills the home ground and one visitors' block, with everyday clothes in both", () => {
    const share = (value: string, lo: number, hi: number) =>
      occurrences(value, lo, hi) / ((hi - lo) * rows);
    expect(share("home", 0, 69)).toBeGreaterThan(0.65);
    expect(share("home", 0, 69)).toBeLessThan(0.87);
    expect(share("away", 0, 69)).toBe(0);
    expect(share("away", 72, 86)).toBeGreaterThan(0.8);
    expect(share("home", 72, 86)).toBe(0);
    expect(shirt(2, 5)).toBe(shirt(2, 5));
  });

  it("spreads clothes in groups instead of a draw per person", () => {
    // Independent draws at this share would match a neighbour 64% of the time.
    let same = 0;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < 68; col++)
        if ((shirt(row, col) === "home") === (shirt(row, col + 1) === "home")) same++;
    expect(same / (68 * rows)).toBeGreaterThan(0.7);
  });
});
