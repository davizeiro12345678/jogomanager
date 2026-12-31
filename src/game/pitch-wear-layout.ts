import { FIELD_X, FIELD_Z } from "./sim-rules";

export type WearZone = Readonly<{
  x: number;
  z: number;
  rx: number;
  rz: number;
  strength: number;
  soil: number;
}>;

/** Zones follow actual foot traffic, not arbitrary brown spots across mowing stripes.
 * Airy ellipses point along the approach, and the two halves are deliberately asymmetric. */
export const PITCH_WEAR_ZONES: readonly WearZone[] = [
  { x: 0, z: -0.2, rx: 4.7, rz: 2.9, strength: 0.52, soil: 0.24 },
  ...([-1, 1] as const).flatMap((side) => [
    // Acceleration, repeated goalkeeping steps and six-yard traffic.
    { x: side * (FIELD_X - 1.8), z: side * 0.75, rx: 4.3, rz: 6.8, strength: 0.89, soil: 0.72 },
    { x: side * (FIELD_X - 6.2), z: side * -4.4, rx: 7.2, rz: 4.1, strength: 0.51, soil: 0.33 },
    { x: side * (FIELD_X - 11), z: 0, rx: 2.8, rz: 1.4, strength: 0.68, soil: 0.55 },
    // Opposite-touchline approach, assistant and technical areas.
    { x: side * 18, z: side * (FIELD_Z - 2.5), rx: 16, rz: 1.9, strength: 0.37, soil: 0.15 },
    { x: side * 9, z: FIELD_Z + 1.1, rx: 9, rz: 1.45, strength: 0.65, soil: 0.51 },
    {
      x: side * (FIELD_X - 2.2),
      z: -side * (FIELD_Z - 1.8),
      rx: 2.9,
      rz: 2.3,
      strength: 0.44,
      soil: 0.31,
    },
  ]),
];

export function pitchWearPixels(
  x: number,
  z: number,
  width: number,
  height: number,
  planeWidth: number,
  planeHeight: number,
) {
  return [(0.5 + x / planeWidth) * width, (0.5 + z / planeHeight) * height] as const;
}
