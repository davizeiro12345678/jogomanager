import { gaitCadence, gaitPhaseAt } from "./gait-kinematics";

export interface VisualMotion {
  time: number;
  yaw: number;
  leanX: number;
  leanZ: number;
  accelerationLean: number;
  phase: number;
  speed: number;
  vx: number;
  vz: number;
  forward: number;
  lateral: number;
  turnRate: number;
  /** Drawn place, and the seconds walked to reach it: 0 when the body jumped. */
  x: number;
  z: number;
  step: number;
  /** Metres drawn that the stride has not walked yet. */
  owed: number;
}
const caches = new WeakMap<object, Map<string, VisualMotion>>();
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Presentation only. Both render paths share the phase and inertia, so LOD
 * promotion keeps the current stride. A frame is sampled at most once. */
export function visualMotionFor(
  owner: object,
  player: { id: string; x: number; z: number; vx: number; vz: number; stamina?: number },
  ball: { x: number; z: number },
  seed: number,
  legLength: number,
  time: number,
  trackBall = false,
  drawn = false,
): VisualMotion {
  let players = caches.get(owner);
  if (!players) {
    players = new Map();
    caches.set(owner, players);
  }
  const previous = players.get(player.id);
  // A failed renderer sample must not contaminate the shared LOD cache.
  if (!Number.isFinite(time)) {
    if (previous) return previous;
    time = 0;
  }
  const finite = (n: number, fallback = 0) => (Number.isFinite(n) ? n : fallback);
  let vx = finite(player.vx, previous?.vx ?? 0);
  let vz = finite(player.vz, previous?.vz ?? 0);
  const px = finite(player.x);
  const pz = finite(player.z);
  const bx = finite(ball.x, px);
  const bz = finite(ball.z, pz);
  let heading = Math.atan2(vx, vz);
  const elapsed = previous ? Math.max(0, time - previous.time) : 0;
  // The Worker's velocity is a packet ahead of the body that is drawn, holds
  // through a pause and ignores the match speed. The legs follow the drawing.
  const dx = previous ? px - previous.x : 0;
  const dz = previous ? pz - previous.z : 0;
  const travel = Math.hypot(dx, dz);
  const follow = drawn && elapsed > 0 && elapsed < 0.5 && travel < 0.3 + elapsed * 12;
  if (previous && follow) {
    const turning = Math.hypot(vx, vz) > 0.5;
    const settle = 1 - Math.exp(-elapsed / 0.12);
    vx = previous.vx + (dx / elapsed - previous.vx) * settle;
    vz = previous.vz + (dz / elapsed - previous.vz) * settle;
    if (!turning) heading = Math.atan2(vx, vz);
  }
  const speed = Math.hypot(vx, vz);
  const desired =
    speed > 0.5 && !(trackBall && speed < 3.1) ? heading : Math.atan2(bx - px, bz - pz);
  let state = previous;
  if (!state || time < state.time) {
    state = {
      time,
      yaw: desired,
      leanX: Math.min(0.18, speed * 0.022),
      leanZ: 0,
      accelerationLean: 0,
      phase: gaitPhaseAt(0, finite(seed)),
      speed,
      vx: vx,
      vz: vz,
      forward: vx * Math.sin(desired) + vz * Math.cos(desired),
      lateral: vx * Math.cos(desired) - vz * Math.sin(desired),
      turnRate: 0,
      x: px,
      z: pz,
      step: 0,
      owed: 0,
    };
    players.set(player.id, state);
    return state;
  }
  if (time === state.time) return state;
  const dt = clamp(elapsed, 0, 0.1);
  const desiredTurn = wrap(desired - state.yaw) * (1 - Math.exp(-(speed > 0.5 ? 13 : 5) * dt));
  // Sprinting athletes need a longer arc than a stationary pivot. Bound the
  // angular speed instead of snapping a running pelvis through a half-turn.
  const maxTurnRate = 14 / (1 + speed * 0.22);
  const turn = clamp(desiredTurn, -maxTurnRate * dt, maxTurnRate * dt);
  state.yaw = wrap(state.yaw + turn);
  const acceleration =
    ((vx - state.vx) * Math.sin(state.yaw) + (vz - state.vz) * Math.cos(state.yaw)) /
    Math.max(elapsed, 1 / 120);
  const inertia = 1 - Math.exp(-9 * dt);
  state.accelerationLean +=
    (clamp(acceleration * 0.009, -0.085, 0.1) - state.accelerationLean) * inertia;
  const ease = 1 - Math.exp(-7 * dt);
  state.leanX += (Math.min(0.18, speed * 0.022) + state.accelerationLean - state.leanX) * ease;
  // Only a running curve needs banking. At walking pace the body pivots around
  // the ball while the feet stay under it, however fast the chest turns.
  const running = clamp((speed - 1.5) / 2.5, 0, 1);
  const bank = clamp(-Math.atan((speed * turn) / Math.max(dt, 1 / 120) / 9.81), -0.22, 0.22);
  state.leanZ += (bank * running * running * (3 - 2 * running) - state.leanZ) * ease;
  state.turnRate += (clamp(turn / Math.max(dt, 1 / 120), -5, 5) - state.turnRate) * ease;
  state.forward = vx * Math.sin(state.yaw) + vz * Math.cos(state.yaw);
  state.lateral = vx * Math.cos(state.yaw) - vz * Math.sin(state.yaw);
  // A long frame advances the stride by the full elapsed time. Clamping the
  // animation clock used to slow only the legs whenever rendering stalled.
  const cadence = gaitCadence(speed, legLength, player.stamina);
  let strides = elapsed * cadence;
  if (follow) {
    // The frame that receives a packet moves less than half of the others.
    state.owed += travel;
    const walked = state.owed * (1 - Math.exp(-elapsed / 0.06));
    state.owed -= walked;
    strides = Math.min(elapsed * 2.6, (walked * cadence) / Math.max(0.2, speed));
  } else state.owed = 0;
  state.phase = (state.phase + strides * Math.PI * 2) % (Math.PI * 2);
  state.x = px;
  state.z = pz;
  state.step = follow ? elapsed : 0;
  state.time = time;
  state.speed = speed;
  state.vx = vx;
  state.vz = vz;
  return state;
}
