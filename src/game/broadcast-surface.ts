import { BOWL_FRONT } from "./stadium-bowl-layout";
import type { SunwardEdge } from "./stadium-structure";

const FRONT_ROW = 3.2;

/** Visual only. The ground outwards of where the sun clears `edge`, the roof or
 * the back of the stands that are drawn, lies in their shade. */
export function roofPitchShade(
  key: readonly [number, number, number],
  edge: SunwardEdge,
  strength: number,
) {
  const [x, y, z] = key;
  const throwX = Math.abs(x) / Math.max(1, y);
  const throwZ = Math.abs(z) / Math.max(1, y);
  const rooms = edge.rooms ? edge.rooms.z - edge.rooms.y * throwZ : Infinity;
  return {
    // A sun steeper than the rake clears the back of an open stand and still
    // meets the heads of its front row.
    edgeX: Math.min(edge.x - edge.y * throwX, BOWL_FRONT.x - FRONT_ROW * throwX),
    edgeZ: Math.min(edge.z - edge.y * throwZ, rooms, BOWL_FRONT.z - FRONT_ROW * throwZ),
    turn: edge.turn,
    sideX: Math.sign(x),
    sideZ: Math.sign(z),
    strength: Math.max(0, Math.min(1, strength)),
  };
}

/** Hand-placed paper stays in the runoff, not sparkling across the grass. */
export function touchlineLitter(index: number, fieldZ: number) {
  return ((index & 1) === 0 ? -1 : 1) * (fieldZ + 1.8 + ((index * 53) % 31) * 0.12);
}

/** Approximate twelve thin water patches with a soft irregular perimeter.
 * Interior coverage is stable, and alpha is zero at the polygon boundary. */
export function puddleWaterCoverage(x: number, y: number): number {
  const angle = Math.atan2(y, x);
  const edge = 0.82 + 0.065 * Math.cos(angle * 5 + 0.6) + 0.055 * Math.sin(angle * 8);
  const d = Math.hypot(x, y);
  const fade = Math.max(0, Math.min(1, (edge - d) / 0.24));
  return fade * fade * (3 - 2 * fade);
}
