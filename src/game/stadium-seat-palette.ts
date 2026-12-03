/**
 * Distant seat-colour atlas. Mixing two clubs with neutral plastic keeps a
 * recognisable home/away presence without an eight-seat red/green checkerboard.
 * Presentation-only: no RNG or state from the match simulation is consumed.
 */
export const STADIUM_SEATS_PER_TILE = 16;

const LAYOUT = [
  "home",
  "neutral",
  "away",
  "home",
  "neutral",
  "away",
  "home",
  "neutral",
  "home",
  "away",
  "neutral",
  "home",
  "away",
  "neutral",
  "home",
  "neutral",
] as const;

const NEUTRAL = ["#485157", "#646b70", "#555c62", "#737778", "#3d4850", "#646056"];

export function stadiumSeatPalette(homeColor: string, awayColor: string): readonly string[] {
  return LAYOUT.map((role, index) => {
    if (role === "home") return homeColor;
    if (role === "away") return awayColor;
    return NEUTRAL[(index * 7 + (index >> 2)) % NEUTRAL.length]!;
  });
}
