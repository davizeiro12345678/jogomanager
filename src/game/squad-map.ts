import { potentialOf } from "./events";
import type { Player } from "./types";

export interface SquadPoint {
  id: string;
  age: number;
  ovr: number;
  potential: number;
}

export interface SquadMap {
  points: SquadPoint[];
  ages: readonly [number, number];
  levels: readonly [number, number];
}

/** Age against level for a squad, with the range the axes have to cover. */
export function squadMap(players: readonly Player[]): SquadMap {
  const points = players.map((player) => ({
    id: player.id,
    age: Math.round(player.age),
    ovr: Math.round(player.ovr),
    potential: Math.round(Math.max(player.ovr, potentialOf(player))),
  }));
  if (points.length === 0) return { points, ages: [16, 36], levels: [50, 90] };
  const ages = points.map((p) => p.age);
  return {
    points,
    ages: [Math.min(17, ...ages) - 1, Math.max(34, ...ages) + 1],
    levels: [
      Math.min(...points.map((p) => p.ovr)) - 2,
      Math.max(...points.map((p) => p.potential)) + 1,
    ],
  };
}

export interface Mark {
  id: string;
  x: number;
  y: number;
}

/** Moves marks sideways, by as little as it takes, until none covers another.
 * Levels never move, so height on the chart stays exact. */
export function spreadMarks(marks: readonly Mark[], gap: number, range: readonly [number, number]) {
  const placed: Mark[] = [];
  const order = [...marks].sort((a, b) => a.x - b.x || a.y - b.y || a.id.localeCompare(b.id));
  for (const mark of order) {
    const spots = [mark.x];
    for (const other of placed) {
      const dy = Math.abs(other.y - mark.y);
      if (dy >= gap) continue;
      const reach = Math.sqrt(gap * gap - dy * dy) + 0.01;
      spots.push(other.x - reach, other.x + reach);
    }
    const free = spots
      .filter((x) => x >= range[0] && x <= range[1])
      .filter((x) => placed.every((o) => Math.hypot(o.x - x, o.y - mark.y) >= gap))
      .sort((a, b) => Math.abs(a - mark.x) - Math.abs(b - mark.x) || a - b);
    placed.push({ ...mark, x: free[0] ?? mark.x });
  }
  return new Map(placed.map((mark) => [mark.id, mark]));
}

/** The next player in reading order for an arrow key: across by age, up by level. */
export function squadNeighbour(
  points: readonly SquadPoint[],
  from: string,
  key: string,
): string | undefined {
  const horizontal = key === "ArrowLeft" || key === "ArrowRight";
  if (!horizontal && key !== "ArrowUp" && key !== "ArrowDown") return undefined;
  const order = [...points].sort(
    (a, b) =>
      (horizontal ? a.age - b.age || a.ovr - b.ovr : a.ovr - b.ovr || a.age - b.age) ||
      a.id.localeCompare(b.id),
  );
  const step = key === "ArrowRight" || key === "ArrowUp" ? 1 : -1;
  return order[order.findIndex((p) => p.id === from) + step]?.id;
}
