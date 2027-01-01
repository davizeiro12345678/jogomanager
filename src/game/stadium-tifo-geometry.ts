import * as THREE from "three";

/** Match the fan-card tifo to the actual stepped stand, rather than floating
 * a solid billboard across the goal-end supporters. */
export function stadiumTifoLayout(rings: number, fieldX: number, fieldZ: number) {
  const n = Number.isFinite(rings) ? Math.max(1, Math.floor(rings)) : 1;
  const middle = Math.max(1, Math.floor(n / 2));
  const rows = Math.max(4, Math.min(7, Math.round(n * 0.5)));
  return {
    centerX: fieldX + 10 + middle * 1.5,
    centerY: 2.8 + middle * 1.45,
    width: Math.min(48, fieldZ * 1.26),
    height: rows * 1.45,
  };
}

/** Metres between the steps and the cards, which are held up in front of the face.
 * Level with the seats, the people of the same rows cut the letters to pieces. */
const HELD_OUT = 1.15;

/** Project the paper cards onto the physical riser slope. At each end the
 * existing ±90° Y rotations mirror the rake away from the playing field.
 * A single mesh/draw per tifo remains, with normals recalculated for lighting. */
export function createStadiumTifoGeometry(
  layout: ReturnType<typeof stadiumTifoLayout>,
): THREE.PlaneGeometry {
  const geometry = new THREE.PlaneGeometry(layout.width, layout.height, 12, 6);
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const rake = 1.5 / 1.45;
  const lift = HELD_OUT / Math.hypot(1, rake);
  for (let index = 0; index < position.count; index++) {
    const y = position.getY(index);
    position.setZ(index, -y * rake + lift);
    position.setY(index, y + lift * rake);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
