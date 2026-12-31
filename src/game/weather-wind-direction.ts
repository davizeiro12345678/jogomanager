import type { WindVector } from "./ball-climate";

/** Renders precipitation in the same horizontal direction as the match ball
 * wind, while keeping the independent visual slider's 0..1 intensity.
 * Without a valid vector, retain the historical +X wind convention.
 *
 * Pure/cosmetic: must not advance the authoritative simulation RNG.
 */
export function weatherWindDrift(
  visualStrength: number,
  matchWind?: WindVector | undefined,
): { x: number; z: number } {
  const strength = Number.isFinite(visualStrength) ? Math.max(0, Math.min(1, visualStrength)) : 0;
  if (!matchWind || !Number.isFinite(matchWind.x) || !Number.isFinite(matchWind.z))
    return { x: strength, z: 0 };
  const magnitude = Math.hypot(matchWind.x, matchWind.z);
  if (magnitude < 1e-6) return { x: strength, z: 0 };
  return {
    x: (matchWind.x / magnitude) * strength,
    z: (matchWind.z / magnitude) * strength,
  };
}
