import type { Slot } from "./formations";
import { FIELD_X, FIELD_Z } from "./sim-rules";

/**
 * Where the team stands for a given ball, as pure arithmetic for the dashboard
 * board. The base position repeats the match engine's own (`sim-team-ai.ts`):
 * slot, mentality shift, ball pull, press line and width. Situations that need
 * an opponent are replaced by a neutral back line, and runs by the place where
 * they end up on average, so this is a reading of the match, not a replay.
 */
export interface BoardTactics {
  mentality: number;
  pressing: number;
  width: number;
}

export interface BoardPoint {
  x: number;
  z: number;
}

export type BoardPhase = "attack" | "defend";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The ball rolls this far ahead of whoever has it, in metres. */
export const FEET = 3.1;

/** Keeps a ball position on the pitch, half a metre inside the lines. */
export function ballOnPitch(ball: BoardPoint): BoardPoint {
  const safe = (v: number, limit: number) => (Number.isFinite(v) ? clamp(v, -limit, limit) : 0);
  return { x: safe(ball.x, FIELD_X - 0.5), z: safe(ball.z, FIELD_Z - 0.5) };
}

/** The team attacks towards +x. In attack, the nearest outfield player is on the ball. */
export function boardShape(
  slots: readonly Slot[],
  tactics: BoardTactics,
  rawBall: BoardPoint,
  phase: BoardPhase,
  /** Player kept on the ball while it moves; otherwise the nearest takes it. */
  preferredHolder?: number,
  /** False for a slot nobody fills, after a sale or a release. */
  filled: readonly boolean[] = [],
): { points: BoardPoint[]; holder: number } {
  const ball = ballOnPitch(rawBall);
  const attacking = phase === "attack";
  const wide = Math.abs(ball.z) > FIELD_Z * 0.7;
  const widthFactor = (0.62 + tactics.width * 0.14) * (!attacking && wide ? 0.76 : 1);
  const pressLine = attacking ? 10 + tactics.mentality * 5 : -6 + tactics.pressing * 7;
  const shift = (tactics.mentality - 2) * 6;

  const points = slots.map((slot): BoardPoint => {
    if (slot.pos === "GK") {
      const stepOut = clamp((24 - (ball.x + FIELD_X)) * 0.42, 0, 9);
      return { x: -FIELD_X + 1.2 + stepOut, z: clamp(ball.z * 0.14, -3.2, 3.2) };
    }
    return {
      x: slot.x * FIELD_X * 0.9 + shift + ball.x * 0.22 + pressLine,
      z: slot.z * FIELD_Z * widthFactor + ball.z * 0.28,
    };
  });

  const gap = (index: number) => Math.hypot(points[index]!.x - ball.x, points[index]!.z - ball.z);
  let holder = -1;
  if (attacking) {
    if (
      preferredHolder !== undefined &&
      slots[preferredHolder] !== undefined &&
      filled[preferredHolder] !== false
    )
      holder = preferredHolder;
    else
      slots.forEach((slot, index) => {
        if (slot.pos === "GK" || filled[index] === false) return;
        if (holder < 0 || gap(index) < gap(holder)) holder = index;
      });
  }

  slots.forEach((slot, index) => {
    const point = points[index]!;
    if (slot.pos === "GK" || index === holder) return;
    if (attacking) {
      const ahead = ball.x - point.x;
      if (slot.pos === "FW") {
        // Half way to the shoulder of a neutral back line.
        const line = clamp(30 + ball.x * 0.22, 12, FIELD_X - 8);
        point.x = point.x * 0.4 + (line + 1.2) * 0.6;
      } else if (slot.pos === "MF") {
        if (Math.abs(slot.z) > 0.45) {
          point.z *= 0.55;
          point.x += 4;
        } else if (ahead > 6) point.x -= 3.5;
      } else if (Math.abs(slot.z) > 0.5 && ahead > -4) {
        // Both full backs overlap for a human's team and turn back 4 m past the
        // man on the ball. Over 16 matches that left them 7 to 9 m further up.
        point.x = Math.max(point.x, Math.min(point.x + 8, ball.x - FEET + 4));
        point.z += Math.sign(slot.z) * 2.3;
      }
    } else if (gap(index) < 18) {
      const pull = slot.pos === "DF" ? 0.35 : 0.6;
      point.x += (ball.x - point.x) * pull;
      point.z += (ball.z - point.z) * pull;
    }
  });
  if (holder >= 0) points[holder] = { x: ball.x - FEET, z: ball.z };

  // Two markers never share a spot; the engine separates bodies the same way.
  // Clamping inside the loop lets players squeezed into a corner slide along it.
  for (let pass = 0; pass < 14; pass++) {
    for (const point of points) {
      point.x = clamp(point.x, -FIELD_X + 1, FIELD_X - 1);
      point.z = clamp(point.z, -FIELD_Z + 1, FIELD_Z - 1);
    }
    if (pass === 13) break;
    for (let a = 0; a < points.length; a++)
      for (let b = a + 1; b < points.length; b++) {
        const p = points[a]!;
        const q = points[b]!;
        const dx = q.x - p.x || 0.01 * (b - a);
        const dz = q.z - p.z || 0.01;
        const distance = Math.hypot(dx, dz);
        if (distance >= 5.2) continue;
        const push = (5.2 - distance) / distance / 2;
        const lockP = a === holder || slots[a]!.pos === "GK" ? 0 : 1;
        const lockQ = b === holder || slots[b]!.pos === "GK" ? 0 : 1;
        const share = lockP + lockQ === 1 ? 2 : 1;
        p.x -= dx * push * lockP * share;
        p.z -= dz * push * lockP * share;
        q.x += dx * push * lockQ * share;
        q.z += dz * push * lockQ * share;
      }
  }
  return { points, holder };
}

export interface BlockMetrics {
  /** Average distance from the back line to the own goal line, in metres. */
  line: number;
  depth: number;
  width: number;
}

export function blockMetrics(slots: readonly Slot[], points: readonly BoardPoint[]): BlockMetrics {
  const outfield = points.filter((_, index) => slots[index]?.pos !== "GK");
  const back = points.filter((_, index) => slots[index]?.pos === "DF");
  if (outfield.length === 0) return { line: 0, depth: 0, width: 0 };
  const xs = outfield.map((p) => p.x);
  const zs = outfield.map((p) => p.z);
  const deepest = back.length ? back : outfield;
  return {
    line: Math.round(deepest.reduce((sum, p) => sum + p.x, 0) / deepest.length + FIELD_X),
    depth: Math.round(Math.max(...xs) - Math.min(...xs)),
    width: Math.round(Math.max(...zs) - Math.min(...zs)),
  };
}

export type PassLevel = "easy" | "medium" | "hard";

export interface PassOption {
  index: number;
  metres: number;
  forward: number;
  level: PassLevel;
}

/** Technique of everyone who can receive on the board: outfield slots that have
 * a player. The goalkeeper is never offered, because the board's ball cannot go
 * back to him. */
export function receiverTechnique(
  slots: readonly Slot[],
  lineup: readonly ({ passing: number } | undefined)[],
): (number | null)[] {
  return slots.map((slot, index) => {
    const player = lineup[index];
    return player && slot.pos !== "GK" ? player.passing : null;
  });
}

/** Up to `limit` team-mates worth a pass; `null` marks a slot nobody fills. A reading of distance and technique,
 * not the engine's draw: the match also counts the opponent in the lane. */
export function passOptions(
  points: readonly BoardPoint[],
  holder: number,
  passing: readonly (number | null)[],
  limit = 3,
): PassOption[] {
  const from = points[holder];
  if (!from) return [];
  const technique = passing[holder] ?? 60;
  return points
    .map((to, index) => {
      const metres = Math.hypot(to.x - from.x, to.z - from.z);
      const quality = 58 + technique * 0.5 + (passing[index] ?? 60) * 0.1 - metres * 1.65;
      const level: PassLevel = quality >= 62 ? "easy" : quality >= 40 ? "medium" : "hard";
      return { index, metres: Math.round(metres), forward: to.x - from.x, level, quality };
    })
    .filter(
      (option) => option.index !== holder && option.metres > 3 && passing[option.index] !== null,
    )
    .sort((a, b) => b.quality + b.forward * 0.9 - (a.quality + a.forward * 0.9))
    .slice(0, limit)
    .map(({ index, metres, forward, level }) => ({ index, metres, forward, level }));
}

/* ------------------------------- projection ------------------------------- */

export interface BoardView {
  /** Pitch half extents on screen axes, already oriented. */
  halfU: number;
  halfV: number;
  focal: number;
  distance: number;
  sin: number;
  cos: number;
  cx: number;
  cy: number;
  upright: boolean;
}

/** Pinhole camera over the pitch. `tilt` 0 looks straight down, 1 is a stand seat. */
export function boardView(
  width: number,
  height: number,
  tilt: number,
  upright: boolean,
): BoardView {
  const halfU = upright ? FIELD_Z : FIELD_X;
  const halfV = upright ? FIELD_X : FIELD_Z;
  const angle = clamp(tilt, 0, 1) * (upright ? 0.5 : 0.62);
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  const distance = 130;
  const nearest = distance - halfV * sin;
  const furthest = distance + halfV * sin;
  const wide = ((width / 2 - 14) * nearest) / halfU;
  const spread = halfV * cos * (1 / nearest + 1 / furthest);
  const focal = Math.min(wide, (height - 34) / spread);
  const near = (focal * halfV * cos) / nearest;
  const far = (focal * halfV * cos) / furthest;
  return {
    halfU,
    halfV,
    focal,
    distance,
    sin,
    cos,
    cx: width / 2,
    cy: height / 2 - (near - far) / 2,
    upright,
  };
}

/** Screen position of a spot on the turf, and the scale things have there. */
export function projectPoint(view: BoardView, point: BoardPoint) {
  const u = view.upright ? point.z : point.x;
  const v = view.upright ? -point.x : point.z;
  const depth = view.distance - v * view.sin;
  return {
    x: view.cx + (view.focal * u) / depth,
    y: view.cy + (view.focal * v * view.cos) / depth,
    scale: view.distance / depth,
  };
}

/** The spot on the turf under a screen position: the inverse of `projectPoint`. */
export function unprojectPoint(view: BoardView, x: number, y: number): BoardPoint {
  const sy = y - view.cy;
  const v = (sy * view.distance) / (view.focal * view.cos + sy * view.sin);
  const u = ((x - view.cx) * (view.distance - v * view.sin)) / view.focal;
  return view.upright ? { x: -v, z: u } : { x: u, z: v };
}
