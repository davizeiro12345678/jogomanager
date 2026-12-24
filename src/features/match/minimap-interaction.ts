import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { SimPlayer } from "@/game/sim-contracts";

export const MINIMAP_W = 232;
export const MINIMAP_H = 152;
export const MINIMAP_PAD = 10;

export function pitchToMinimapX(x: number, width = MINIMAP_W, pad = MINIMAP_PAD): number {
  return pad + ((x + FIELD_X) / (FIELD_X * 2)) * (width - pad * 2);
}

export function pitchToMinimapZ(z: number, height = MINIMAP_H, pad = MINIMAP_PAD): number {
  return pad + ((z + FIELD_Z) / (FIELD_Z * 2)) * (height - pad * 2);
}

export function minimapToPitch(
  canvasX: number,
  canvasY: number,
  width = MINIMAP_W,
  height = MINIMAP_H,
  pad = MINIMAP_PAD,
): { x: number; z: number } {
  const usableW = Math.max(1, width - pad * 2);
  const usableH = Math.max(1, height - pad * 2);
  const nx = Math.max(0, Math.min(1, (canvasX - pad) / usableW));
  const nz = Math.max(0, Math.min(1, (canvasY - pad) / usableH));
  return {
    x: (nx * 2 - 1) * FIELD_X,
    z: (nz * 2 - 1) * FIELD_Z,
  };
}

export type MinimapPickResult =
  { kind: "player"; player: SimPlayer } | { kind: "pitch"; x: number; z: number };

export function pickMinimapTarget(
  players: readonly SimPlayer[],
  canvasX: number,
  canvasY: number,
  width = MINIMAP_W,
  height = MINIMAP_H,
  pad = MINIMAP_PAD,
  hitRadiusPx = 11,
): MinimapPickResult {
  let best: SimPlayer | null = null;
  let bestDistSq = hitRadiusPx * hitRadiusPx;
  for (const player of players) {
    if (player.sentOff) continue;
    const dx = pitchToMinimapX(player.x, width, pad) - canvasX;
    const dy = pitchToMinimapZ(player.z, height, pad) - canvasY;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestDistSq) {
      bestDistSq = d2;
      best = player;
    }
  }
  if (best) return { kind: "player", player: best };
  const pitch = minimapToPitch(canvasX, canvasY, width, height, pad);
  return { kind: "pitch", ...pitch };
}
