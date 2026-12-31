import { FIELD_X, FIELD_Z } from "@/game/sim-rules";
import type { TimeOfDay } from "@/game/matchday";

export const FLOODLIGHT_RACK_HEIGHT = 28.5;
const corners = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

export const FLOODLIGHTS = corners.map(([side, end]) => {
  const x = side * (FIELD_X + 20);
  const z = end * (FIELD_Z + 22);
  const yaw = Math.atan2(-x, -z);
  return {
    x,
    z,
    yaw,
    // Just past the front surface of the lamp housings, in the rack's local +Z.
    aperture: [x + 0.65 * Math.sin(yaw), FLOODLIGHT_RACK_HEIGHT, z + 0.65 * Math.cos(yaw)] as const,
    target: [side * FIELD_X * 0.48, 0, end * FIELD_Z * 0.44] as const,
  };
});

export function floodlightsOn(time: TimeOfDay) {
  return time !== "dia";
}
