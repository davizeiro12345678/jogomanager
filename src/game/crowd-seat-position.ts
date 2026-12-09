import * as THREE from "three";
import type { crowdSeatVariation } from "./stadium-visual-calibration";

/** Subtle, fixture-stable offsets break the mechanically perfect spectator grid
 * without changing rows, adding a mesh, or advancing the match RNG. Long-side
 * stands run along X; end stands run along Z. Each seat still makes exactly
 * one Vector3, and all offsets stay inside its seating bay. */
export function stadiumCrowdSeatPosition(
  x: number,
  y: number,
  z: number,
  variation: ReturnType<typeof crowdSeatVariation>,
  rowAxis: "x" | "z",
): THREE.Vector3 {
  const longitudinal = (variation.offset - 0.5) * 0.24;
  const height = (variation.shade - 0.5) * 0.18;
  const depth = (variation.shirt - 0.5) * 0.2;
  return rowAxis === "x"
    ? new THREE.Vector3(x + longitudinal, y + height, z + depth)
    : new THREE.Vector3(x + depth, y + height, z + longitudinal);
}
