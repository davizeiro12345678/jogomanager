import { expect, it } from "vitest";
import { formatMoney, formatWage } from "./economy";
import { spreadMarks, squadMap, squadNeighbour } from "./squad-map";
import type { Player } from "./types";

const person = (id: string, age: number, ovr: number, potential?: number) =>
  ({ id, age, ovr, potential }) as Player;

it("keeps every player inside the axes, growth included", () => {
  const map = squadMap([
    person("a", 24, 80, 84),
    person("b", 24, 80, 80),
    person("c", 24, 81, 90),
    person("d", 31, 70, 60),
  ]);
  for (const p of map.points) {
    expect(p.age).toBeGreaterThan(map.ages[0]);
    expect(p.age).toBeLessThan(map.ages[1]);
    expect(p.potential).toBeGreaterThanOrEqual(p.ovr);
    expect(p.potential).toBeLessThanOrEqual(map.levels[1]);
  }
  expect(squadMap([]).points).toEqual([]);
});

it("moves crowded marks sideways until none covers another, and never up or down", () => {
  const marks = Array.from({ length: 26 }, (_, i) => ({
    id: `p${String(i).padStart(2, "0")}`,
    x: 60 + (i % 5) * 14,
    y: 100 + (i % 7) * 9,
  }));
  const spots = [...spreadMarks(marks, 22, [40, 340]).values()];
  spots.forEach((a, i) => {
    expect(a.y).toBe(marks.find((m) => m.id === a.id)!.y);
    for (const b of spots.slice(i + 1))
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(22);
  });
  expect(spreadMarks([{ id: "solo", x: 80, y: 10 }], 22, [40, 340]).get("solo")!.x).toBe(80);
});

it("walks the map with the arrow keys and stops at the edges", () => {
  const { points } = squadMap([
    person("young", 18, 60),
    person("mid", 25, 75),
    person("old", 33, 70),
  ]);
  expect(squadNeighbour(points, "young", "ArrowRight")).toBe("mid");
  expect(squadNeighbour(points, "old", "ArrowRight")).toBeUndefined();
  expect(squadNeighbour(points, "young", "ArrowUp")).toBe("old");
  expect(squadNeighbour(points, "mid", "Tab")).toBeUndefined();
});

it("writes a debt with the sign before the currency", () => {
  expect(formatMoney(-2.2)).toBe("-€2,2M");
  expect(formatMoney(78.2)).toBe("€78,2M");
  expect(formatMoney(-0.01)).toBe("€0,0M");
});

it("writes money and wages the way each language does", () => {
  expect(formatMoney(24.3, 1, "en")).toBe("€24.3M");
  expect(formatMoney(24.3, 1, "es")).toBe("€24,3M");
  expect(formatWage(228)).toBe("€228k/sem");
  expect(formatWage(228, "es")).toBe("€228k/sem");
  expect(formatWage(228, "en")).toBe("€228k/week");
});
