/** Deterministic pitch-plane mechanics, shared by Worker and server replay.
 * Metres, seconds and kilograms; tactical destinations remain in MatchSim. */
import { HIGH_FIDELITY_PHYSICS_STEP, highFidelitySubsteps } from "./physics-quality";

export interface AthleteBody {
  x: number;
  z: number;
  vx: number;
  vz: number;
  pace: number;
  physical: number;
  stamina: number;
  weightKg?: number;
}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
/** `Math.hypot(a, b)` with the arithmetic V8 uses, so every bit and every replay
 * hash stay the same. The built-in is an uninlined call, and the live match
 * makes it twice for each athlete in each physics slice. */
export function planarLength(a: number, b: number): number {
  const absA = Math.abs(a);
  const absB = Math.abs(b);
  const largest = Math.max(absA, absB);
  if (!(largest > 0 && largest < Infinity)) return largest;
  const scaledA = absA / largest;
  const scaledB = absB / largest;
  return Math.sqrt(scaledA * scaledA + scaledB * scaledB) * largest;
}
const mass = (p: AthleteBody) => (Number.isFinite(p.weightKg) ? clamp(p.weightKg!, 45, 130) : 78);
// A 1 / 15 spatial tick plus the retained <1/139 remainder can need eleven
// slices. This applies only to live motion; long recovery intervals still use
// a bounded fallback below.
const MAX_LIVE_ATHLETE_SUBSTEPS = 11;
const FIXED_SLICE_RESPONSE = 1 - Math.exp(-6 * HIGH_FIDELITY_PHYSICS_STEP);
const liveRemainder = new WeakMap<AthleteBody, number>();
export const athleteRemainder = (body: AthleteBody) => liveRemainder.get(body) ?? 0;
export function restoreAthleteRemainder(body: AthleteBody, remainder: number) {
  if (!Number.isFinite(remainder) || remainder < 0 || remainder >= HIGH_FIDELITY_PHYSICS_STEP)
    throw new Error("Invalid athlete integration remainder");
  liveRemainder.set(body, remainder);
}

/** Bounded acceleration, stopping distance and continuous coasting. Substeps
 * keep a coarse fast-forward tick consistent with the live match clock. */
export function advanceAthlete(
  p: AthleteBody,
  tx: number,
  tz: number,
  maxSpeed: number,
  dt: number,
  traction: number,
) {
  if (!Number.isFinite(dt) || dt <= 0) return;
  const grip = clamp(traction, 0.4, 1.1);
  const force =
    ((4 + clamp(p.pace, 0, 100) * 0.018 + clamp(p.physical, 0, 100) * 0.012) *
      (0.72 + clamp(p.stamina, 0, 100) * 0.0028) *
      78) /
    mass(p);
  const acceleration = clamp(force, 3.2, 7.5) * grip;
  const braking = (7.2 + clamp(p.physical, 0, 100) * 0.02) * grip;
  // Spatial motion resolves at 139 Hz minimum while the deterministic match
  // clock, AI and rules remain at 30 Hz. Ten slices cover the live 1 / 15 s
  // motion interval without letting fast-forward create unbounded work.
  const carried = liveRemainder.get(p) ?? 0;
  const accumulated = dt + carried;
  const fixedSteps = Math.floor(accumulated / HIGH_FIDELITY_PHYSICS_STEP);
  // The ordinary live path runs identical 1 / 139 slices regardless of the
  // outer render or Worker cadence. The weak remainder never becomes career
  // data and is deterministic for the fixed 30 Hz match clock.
  const useFixedSlices = fixedSteps <= MAX_LIVE_ATHLETE_SUBSTEPS;
  const steps = useFixedSlices ? fixedSteps : highFidelitySubsteps(dt, MAX_LIVE_ATHLETE_SUBSTEPS);
  if (useFixedSlices)
    liveRemainder.set(p, Math.max(0, accumulated - steps * HIGH_FIDELITY_PHYSICS_STEP));
  else liveRemainder.delete(p);
  // Every slice of a call has the same length, so the exponential response is
  // computed once per call (bit-identical to computing it inside the loop).
  const h = useFixedSlices ? HIGH_FIDELITY_PHYSICS_STEP : dt / steps;
  const response = useFixedSlices ? FIXED_SLICE_RESPONSE : 1 - Math.exp(-6 * h);
  const maxDesired = Math.max(0, maxSpeed);
  const halfH = 0.5 * h;
  // These bounds are invariant over every deterministic physics substep.
  const brakingTwice = 2 * braking;
  const brakingStepLimit = braking * h;
  const accelerationStepLimit = acceleration * h;
  // Integrate in scalar registers and commit the result once. The order of
  // every floating-point operation is unchanged, preserving replay hashes.
  let x = p.x;
  let z = p.z;
  let vx = p.vx;
  let vz = p.vz;
  for (let i = 0; i < steps; i++) {
    const dx = tx - x,
      dz = tz - z,
      distance = planarLength(dx, dz);
    const desiredSpeed = Math.min(
      maxDesired,
      Math.sqrt(brakingTwice * Math.max(0, distance - 0.08)),
    );
    let ux = 0,
      uz = 0;
    if (distance > 0.00001) {
      ux = (dx / distance) * desiredSpeed;
      uz = (dz / distance) * desiredSpeed;
    }
    const dvx = ux - vx,
      dvz = uz - vz,
      change = planarLength(dvx, dvz);
    // Deceleration may use more force than launch, but never teleports velocity.
    const slowing = dvx * vx + dvz * vz < 0;
    const limit = slowing ? brakingStepLimit : accelerationStepLimit;
    const factor = change > 0 ? Math.min(response, limit / change) : 0;
    const oldX = vx,
      oldZ = vz;
    vx += dvx * factor;
    vz += dvz * factor;
    // Halving is exact in binary floating point, so this equals `* 0.5 * h`.
    x += (oldX + vx) * halfH;
    z += (oldZ + vz) * halfH;
  }
  p.x = x;
  p.z = z;
  p.vx = vx;
  p.vz = vz;
}

/** Inelastic shoulder contact with limited tangential friction. Equal and
 * opposite impulses conserve momentum and dissipate kinetic energy. */
export function athleteContact(a: AthleteBody, b: AthleteBody, nx: number, nz: number) {
  const closing = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
  if (closing >= 0) return;
  const inverseA = 1 / mass(a),
    inverseB = 1 / mass(b),
    inverse = inverseA + inverseB;
  const impulse = (-closing * 1.06) / inverse;
  const tangent = (b.vx - a.vx) * -nz + (b.vz - a.vz) * nx;
  const friction = clamp(-tangent / inverse, -impulse * 0.18, impulse * 0.18);
  const ix = nx * impulse - nz * friction,
    iz = nz * impulse + nx * friction;
  a.vx -= ix * inverseA;
  a.vz -= iz * inverseA;
  b.vx += ix * inverseB;
  b.vz += iz * inverseB;
}
