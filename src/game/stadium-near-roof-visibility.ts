import { stadiumRoofEdge } from "./stadium-structure";

/** Keep camera-controlled roof meshes outside any enclosing static batch. */
export const CAMERA_SIDE_ROOF_BATCH_USER_DATA = { staticBatchDynamic: true } as const;

/** Camera-only occlusion protection; does not affect physics or replay state. */
export function shouldShowCameraSideRoof(
  camera: { y: number; z: number },
  forward: { z: number },
  rings: number,
): boolean {
  if (![camera.y, camera.z, forward.z, rings].every(Number.isFinite) || rings < 1) return true;
  const edge = stadiumRoofEdge(rings);
  // The slab, its fascia and the trusses below it: a lens among them sees steel.
  return !(camera.z > edge.z - 1 && camera.y > edge.y - 2.6 && camera.y < 49 && forward.z < -0.35);
}
