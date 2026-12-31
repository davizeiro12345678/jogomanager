import type * as THREE from "three";

type Wind = Readonly<{ x: number; z: number; strength01?: number }>;
type BladeWindUniforms = {
  uWind: { value: number };
  uWindDirection: { value: THREE.Vector2 };
};

/** Render-only inertia for the grass's blade direction and gust amplitude.
 * A server wind update must not rotate all blades instantaneously. The short
 * (~0.3 s) critically damped visual transition is independent from the
 * authoritative weather and uses no allocations or material recompilation.
 */
export function updateGrassWindResponse(
  uniforms: BladeWindUniforms,
  wind: Wind | undefined,
  dt: number,
): BladeWindUniforms {
  if (!Number.isFinite(dt) || dt <= 0) return uniforms;
  const time = Math.min(dt, 0.1);
  const blend = 1 - Math.exp(-3.5 * time);
  const strength = Number.isFinite(wind?.strength01)
    ? Math.min(1, Math.max(0, wind!.strength01!))
    : 0.25;
  const next = strength * 1.6;
  const current = Number.isFinite(uniforms.uWind.value) ? uniforms.uWind.value : next;
  uniforms.uWind.value = current + (next - current) * blend;
  const targetX = wind?.x ?? 0;
  const targetZ = wind?.z ?? 0;
  if (
    Number.isFinite(targetX) &&
    Number.isFinite(targetZ) &&
    Math.hypot(targetX, targetZ) > 0.001
  ) {
    const dir = uniforms.uWindDirection.value;
    const angle = Math.atan2(dir.y, dir.x);
    const destination = Math.atan2(targetZ, targetX);
    const difference = Math.atan2(Math.sin(destination - angle), Math.cos(destination - angle));
    const updated = angle + difference * blend;
    dir.set(Math.cos(updated), Math.sin(updated));
  } else if (
    Number.isFinite(uniforms.uWindDirection.value.x) &&
    Number.isFinite(uniforms.uWindDirection.value.y) &&
    uniforms.uWindDirection.value.lengthSq() > 1e-6
  ) {
    uniforms.uWindDirection.value.normalize();
  } else {
    uniforms.uWindDirection.value.set(1, 0);
  }
  return uniforms;
}
