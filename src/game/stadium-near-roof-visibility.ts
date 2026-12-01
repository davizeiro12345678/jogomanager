import { FIELD_Z } from "./sim-rules";

/** Camera-only occlusion protection; does not affect physics or replay state. */
export function shouldShowCameraSideRoof(
  camera: { y: number; z: number },
  forward: { z: number },
  rings: number,
): boolean {
  if (![camera.y, camera.z, forward.z, rings].every(Number.isFinite) || rings < 1) return true;
  const roofTop = 2 + rings * 1.45 + 7 + 0.3;
  const innerEdge = FIELD_Z + 9 + rings * 1.5 - 2;
  return !(camera.z > innerEdge && camera.y > roofTop && camera.y < 49 && forward.z < -0.35);
}
