import type { ShotTechnique } from "./match-physics-extras";
/** Select a physically reachable strike without consuming additional RNG. */
export function selectV3ShotTechnique(
  distance: number,
  height: number,
  roll: number,
): ShotTechnique {
  if (distance > 22) return "shotPower";
  const h = Number.isFinite(height) ? height : 0;
  if (h >= 1.2 && h <= 1.9 && distance < 17 && roll < 0.08) return "bicycle";
  if (h >= 0.55 && h <= 1.9 && roll < 0.48) return "volley";
  if (roll < 0.12 && h < 0.55) return "chip";
  return roll < 0.6 ? "shotPlaced" : "shot";
}
