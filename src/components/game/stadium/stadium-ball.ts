import type { SimView } from "@/game/sim-contracts";
import type { Object3D, Vector3 } from "three";

const BALL_RADIUS = 0.12;

/** Visual-only presentation. The match simulation stays authoritative. */
export function presentationBall(sim: SimView) {
  return sim.visualBall ?? sim.ball;
}

/** Apply cosmetic rolling and airborne spin independently of match physics. */
export function rotatePresentationBall(
  ball: Object3D,
  axis: Vector3,
  state: { vx: number; vz: number; height: number },
  spin: number,
  delta: number,
  discontinuity: boolean,
  dx: number,
  dz: number,
  dy?: number,
) {
  if (discontinuity) return;
  if (state.height <= 0.2) {
    // Rolling without slipping: advance orientation by rendered distance.
    // This follows interpolation and playback speed, and stops on pause.
    const distance = Math.hypot(dx, dz);
    if (Number.isFinite(distance) && distance > 0.00001) {
      axis.set(dz, 0, -dx).normalize();
      ball.rotateOnWorldAxis(axis, distance / BALL_RADIUS);
    }
    return;
  }
  // A paused match keeps rendering camera frames: a ball drawn in the same
  // place must not keep spinning in mid-air.
  if (dy !== undefined && !(Math.hypot(dx, dz, dy) > 0.00001)) return;
  const speed = Math.hypot(state.vx, state.vz);
  if (Number.isFinite(speed) && speed > 0.03) {
    axis.set(state.vz, 0, -state.vx).normalize();
    ball.rotateOnWorldAxis(axis, Math.min(90, speed / BALL_RADIUS) * delta * 0.35);
  }
  if (Number.isFinite(spin) && spin !== 0) {
    // The match bends the ball along (-vz, vx) * spin. Magnus force is
    // omega x v, so that bend needs the spin vector pointing down Y.
    ball.rotateOnWorldAxis(axis.set(0, 1, 0), -spin * delta);
  }
}

/**
 * The Worker/renderer already interpolates `visualBall`. Applying a second
 * camera-side spring makes the ball visibly lag behind the player's boot.
 * The same applies while a player possesses the ball: ball-foot contact must
 * follow the authoritative rendered position, not a trailing approximation.
 * Only bare canonical, free-ball positions retain legacy smoothing.
 */
export function ballHorizontalBlend(
  deltaSeconds: number,
  opts: { hasVisualBall: boolean; isHeld: boolean; discontinuity: boolean },
): number {
  if (opts.hasVisualBall || opts.isHeld || opts.discontinuity) return 1;
  const dt = Number.isFinite(deltaSeconds) ? Math.max(0, Math.min(deltaSeconds, 0.05)) : 0;
  return 1 - Math.exp(-42 * dt);
}

/**
 * Stadium lights cast a diffused contact shadow. As the ball rises the
 * penumbra grows and loses contrast; it must not shrink into a sharp disk.
 * Clamped, finite values also prevent invalid replay frames from polluting
 * the Three.js instance matrix or material opacity.
 */
export function ballShadowAppearance(
  height: number,
  out: { scale: number; opacity: number } = { scale: 1, opacity: 0.42 },
): { scale: number; opacity: number } {
  const elevation = Number.isFinite(height) ? Math.max(0, height - BALL_RADIUS) : 0;
  out.scale = 1 + Math.min(2.1, elevation * 0.3);
  out.opacity = 0.42 / (1 + elevation * 0.65);
  return out;
}

/** Ground contact follows the vertical reversal, even when several frames
 * separate the bounce from the ball's previous apex. */
export function ballGroundImpact(previousVelocity: number, velocity: number, height: number) {
  return Number.isFinite(previousVelocity) &&
    Number.isFinite(velocity) &&
    Number.isFinite(height) &&
    previousVelocity < -0.6 &&
    velocity >= 0 &&
    height < 0.35
    ? -previousVelocity
    : 0;
}

export function ballWaterSpray(impact: number, wet: number) {
  if (!Number.isFinite(impact) || !Number.isFinite(wet) || wet <= 0.5) return 0;
  return Math.max(0, Math.min(1, (impact - 1.4) * 0.26)) * Math.min(1, (wet - 0.5) * 2);
}
