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

/** Moulded polypropylene bleaches and gathers dust outdoors. Raw kit colours at
 * full saturation out-shouted the players and the crowd sitting on them. */
function weathered(color: string, keep: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) return color;
  const value = Number.parseInt(match[1]!, 16);
  const channels = [value >> 16, (value >> 8) & 255, value & 255];
  const grey = channels[0]! * 0.3 + channels[1]! * 0.59 + channels[2]! * 0.11;
  return `#${channels
    .map((channel) =>
      Math.round((grey * 0.9 + 8) * (1 - keep) + channel * keep * 0.88)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function stadiumSeatPalette(homeColor: string, awayColor: string): readonly string[] {
  const home = weathered(homeColor, 0.74);
  const away = weathered(awayColor, 0.5);
  return LAYOUT.map((role, index) => {
    if (role === "home") return home;
    if (role === "away") return away;
    return NEUTRAL[(index * 7 + (index >> 2)) % NEUTRAL.length]!;
  });
}
