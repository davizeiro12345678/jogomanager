/**
 * Deterministic physics refinements for the 3D match.
 *
 * Pure functions only (no randomness, no React/three): MatchSim and the Rapier
 * ball authority call them with values they already own, so seeds, replays and
 * server re-simulation stay reproducible.
 */
import { highFidelitySubsteps } from "./physics-quality";
import { FIELD_X, GOAL_H, GOAL_Z, type WeatherKind } from "./sim-rules";

const clamp = (n: number, lo: number, hi: number) =>
  Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo;

/** 1. Shot technique: each strike style has its own power, loft and spin. */
export type ShotTechnique = "shotPower" | "shot" | "shotPlaced" | "chip" | "volley" | "bicycle";

export interface ShotProfile {
  readonly power: number;
  readonly spin: number;
  /** Extra arrival height (m) relative to the decided target. */
  readonly loft: number;
}

const SHOT_PROFILES: Readonly<Record<ShotTechnique, ShotProfile>> = {
  shotPower: { power: 1.12, spin: 0.55, loft: 0 },
  shot: { power: 1, spin: 1, loft: 0 },
  shotPlaced: { power: 0.82, spin: 1.7, loft: 0 },
  chip: { power: 0.6, spin: 0.4, loft: 1.1 },
  volley: { power: 1.08, spin: 0.7, loft: 0.15 },
  bicycle: { power: 0.9, spin: 0.5, loft: 0.3 },
};
for (const profile of Object.values(SHOT_PROFILES)) Object.freeze(profile);

/** Return a shared, immutable authored profile; neither half can poison it. */
export function shotProfile(technique: ShotTechnique): ShotProfile {
  return SHOT_PROFILES[technique];
}

/** 2. Fatigue costs strike power: below 55 stamina a shot loses up to 12%. */
export function fatigueStrikeFactor(stamina: number): number {
  return 1 - clamp(55 - stamina, 0, 43) * 0.0028;
}

/** 3. Strength duels: the heavier, stronger body yields less ground. */
export function bodyContactShare(
  aPhysical: number,
  aKg: number | undefined,
  bPhysical: number,
  bKg: number | undefined,
): number {
  const strength = (physical: number, kg: number | undefined) =>
    clamp(kg ?? 78, 45, 130) * (0.7 + clamp(physical, 0, 100) * 0.006);
  const a = strength(aPhysical, aKg);
  const b = strength(bPhysical, bKg);
  // share of the overlap A absorbs; never fully immovable
  return clamp(b / (a + b), 0.2, 0.8);
}

/** 4. Pitch wear: a wet pitch churns up and loses grip as the match goes on. */
export function pitchTraction(weather: WeatherKind, matchSeconds: number): number {
  if (weather !== "rain") return 1;
  const wear = clamp(matchSeconds / (90 * 60), 0, 1.4);
  return 0.72 - wear * 0.06;
}

/** 5. Quadratic air drag (m/s² per (m/s)²) — fast shots lose pace in flight. */
export const QUADRATIC_AIR_DRAG = 0.0055;
export function quadraticDragDeceleration(speed: number): number {
  const v = clamp(speed, 0, 60);
  return QUADRATIC_AIR_DRAG * v * v;
}

/** 6. Rolling stop: below this speed a grounded ball settles instead of creeping. */
export const ROLLING_STOP_SPEED = 0.35;
export function settlesOnTurf(speed: number, height: number): boolean {
  return speed < ROLLING_STOP_SPEED && height <= 0.13;
}

/** 7. Block rebound: slides absorb more, and heavy defenders deaden the ball. */
export function blockRestitution(slide: boolean, defenderKg: number | undefined): number {
  const mass = clamp(defenderKg ?? 78, 45, 130);
  return (slide ? 0.75 : 1) * (1.1 - (mass - 45) / 425);
}

/** 8. Goalkeeper parry: rebound scales with shot pace and the keeper's strength. */
export function parryReboundSpeed(base: number, shotSpeed: number, gkPhysical: number): number {
  const pace = clamp(shotSpeed / 30, 0.5, 1.4);
  const hands = 1.15 - clamp(gkPhysical, 0, 100) * 0.003;
  return base * pace * hands;
}

/** 9. Header energy: incoming cross pace and jumping power add to the header. */
export function headerPower(base: number, incomingSpeed: number, physical: number): number {
  return base + clamp(incomingSpeed, 0, 30) * 0.18 + clamp(physical, 0, 100) * 0.03;
}

/** 10. First-touch spill: a hard or wet ball bounces further off a bad touch. */
export function firstTouchSpill(base: number, incomingSpeed: number, weather: WeatherKind): number {
  const pace = 0.7 + clamp(incomingSpeed, 0, 34) * 0.02;
  return base * pace * (weather === "rain" ? 1.18 : 1);
}

interface BallContactInput {
  vx: number;
  vz: number;
  vy: number;
  playerVx: number;
  playerVz: number;
  offsetX: number;
  offsetZ: number;
  height: number;
}

function contactFrame(input: BallContactInput) {
  const playerVx = clamp(input.playerVx, -12, 12);
  const playerVz = clamp(input.playerVz, -12, 12);
  const vx = clamp(input.vx, -60, 60) - playerVx;
  const vz = clamp(input.vz, -60, 60) - playerVz;
  const x = clamp(input.offsetX, -4, 4);
  const z = clamp(input.offsetZ, -4, 4);
  const distance = Math.hypot(x, z);
  const speed = Math.hypot(vx, vz);
  // At the exact centre the normal is undefined. Oppose the incident
  // relative velocity instead of choosing a team-dependent direction.
  const nx = distance > 1e-4 ? x / distance : speed > 1e-4 ? -vx / speed : 0;
  const nz = distance > 1e-4 ? z / distance : speed > 1e-4 ? -vz / speed : 0;
  return {
    playerVx,
    playerVz,
    nx,
    nz,
    normal: vx * nx + vz * nz,
    tangent: -vx * nz + vz * nx,
  };
}

/**
 * Oblique impacts preserve some tangential momentum. Restitution acts only on
 * the normal in the moving player's frame, so a glancing shot can continue
 * downstream rather than always bouncing back to the shooter.
 */
export function glancingBlockResponse(
  input: BallContactInput,
  slide: boolean,
  weightKg: number | undefined,
) {
  const { playerVx, playerVz, nx, nz, normal, tangent } = contactFrame(input);
  const impact = Math.max(0, -normal);
  const vy = clamp(input.vy, -30, 30);
  const grounded = input.height < 0.3;
  const bounce = Math.max(0, normal) * 0.55 + impact * 0.33 * blockRestitution(slide, weightKg);
  const scrape = tangent * (slide ? 0.58 : 0.73);
  return {
    vx: playerVx + nx * bounce - nz * scrape,
    vz: playerVz + nz * bounce + nx * scrape,
    vy: grounded
      ? Math.min(2.2, Math.max(0, vy * 0.38) + impact * (slide ? 0.1 : 0.065))
      : clamp(vy * 0.52 + impact * 0.035, -6, 3.2),
    // Sim's spin value is lateral acceleration, not angular velocity.
    spin: clamp((tangent - scrape) * -0.16, -2.4, 2.4),
  };
}

/**
 * A missed cushion sheds pace at the actual touch, with a weaker grip on wet
 * grass. Keeps the ball's contact height and the direction of its approach.
 */
export function missedCushionResponse(
  input: BallContactInput,
  weather: WeatherKind,
  skill: number,
) {
  const { playerVx, playerVz, nx, nz, normal, tangent } = contactFrame(input);
  const wet = weather === "rain";
  const control = clamp(skill, 0, 1);
  const impact = Math.max(0, -normal);
  const bounce = Math.max(0, normal) * 0.42 + impact * (wet ? 0.3 : 0.24) * (1 - 0.3 * control);
  const scrape = tangent * ((wet ? 0.58 : 0.47) - 0.13 * control);
  const vy = clamp(input.vy, -30, 30);
  return {
    vx: playerVx * 0.72 + nx * bounce - nz * scrape,
    vz: playerVz * 0.72 + nz * bounce + nx * scrape,
    vy:
      input.height > 0.3
        ? clamp(vy * 0.42 - 0.25, -5, 1.7)
        : clamp(Math.max(0, vy) * 0.2 + impact * 0.055, 0, 1.4),
    spin: clamp((tangent - scrape) * -0.12, -1.8, 1.8),
    beforeTrap: input.height > 0.9 ? 0.16 : 0.1,
  };
}

/** Clean tackles start an independent ball rollout from the existing point. */
export function tackleDeflection(
  contactX: number,
  contactZ: number,
  challengeSpeed: number,
  attackDirection: number,
  slide: boolean,
) {
  // A non-finite source must not propagate NaNs into the authoritative
  // ball state and every replay checkpoint. Valid positive speeds are
  // preserved, while corrupted/negative inputs fail closed.
  const x = Number.isFinite(contactX) ? contactX : 0;
  const z = Number.isFinite(contactZ) ? contactZ : 0;
  const reach = Math.hypot(x, z);
  const speed = (slide ? 5.2 : 3.2) + Math.min(1.2, clamp(challengeSpeed, 0, 60) * 0.14);
  const forward = Number.isFinite(attackDirection) && attackDirection < 0 ? -1 : 1;
  return {
    vx: reach > 0.01 ? (x / reach) * speed : forward * speed,
    vz: reach > 0.01 ? (z / reach) * speed : 0,
    vy: slide ? 1.15 : 0.3,
    beforeTrap: slide ? 0.16 : 0.12,
  };
}

/**
 * Revision-2-only goalkeeper reach at the moment the ball crosses the save
 * plane. The athlete has already advanced continuously during the flight.
 * This is a collision-space approximation, not a teleport or extra RNG.
 */
export function goalkeeperCanReach(
  goalkeeperX: number,
  goalkeeperZ: number,
  planeX: number,
  ballZ: number,
  height: number,
  defending: number,
  stamina: number,
): boolean {
  if (![goalkeeperX, goalkeeperZ, planeX, ballZ, height, defending, stamina].every(Number.isFinite))
    return false;
  if (height < 0 || height > 2.65) return false;
  const lateral = Math.abs(ballZ - goalkeeperZ);
  const forward = Math.abs(planeX - goalkeeperX);
  const reaction = 0.75 + (clamp(defending, 0, 100) / 100) * 1.1;
  const fatigue = 0.75 + (clamp(stamina, 0, 100) / 100) * 0.25;
  const reach = (0.95 + reaction) * fatigue;
  const highBallPenalty = height > 1.8 ? (height - 1.8) * 0.22 : 0;
  // A catch may happen before the goal-line plane: forward separation has
  // weaker influence than lateral mismatch, but remains bounded.
  return Math.hypot(lateral, forward * 0.2) + highBallPenalty <= reach;
}

/**
 * Closest swept contact point for a fast-moving ball and a stationary athlete.
 * Unlike a frame-end overlap check, this cannot tunnel through a defender.
 * The caller must check ball height at the returned fraction as well.
 * No random input, movement, collision response or allocation-heavy sampling.
 */
export function sweptBallPlayerContact(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
  athleteX: number,
  athleteZ: number,
  radius: number,
): { fraction: number; distance: number } | null {
  if (
    !Number.isFinite(fromX) ||
    !Number.isFinite(fromZ) ||
    !Number.isFinite(toX) ||
    !Number.isFinite(toZ) ||
    !Number.isFinite(athleteX) ||
    !Number.isFinite(athleteZ) ||
    !Number.isFinite(radius) ||
    radius <= 0 ||
    radius > 3
  )
    return null;
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const lengthSq = dx * dx + dz * dz;
  if (!Number.isFinite(lengthSq)) return null;
  const closest =
    lengthSq > 1e-10
      ? Math.max(0, Math.min(1, ((athleteX - fromX) * dx + (athleteZ - fromZ) * dz) / lengthSq))
      : 1;
  const distance = Math.hypot(fromX + dx * closest - athleteX, fromZ + dz * closest - athleteZ);
  return Number.isFinite(distance) && distance <= radius ? { fraction: closest, distance } : null;
}

/**
 * Continuous v3 contact against an athlete moving during the same tick.
 * Calculate first surface entry in relative space, not the point of closest
 * approach. Both trajectories are interpolated linearly over [0,1].
 * The historical v2 endpoint/closest-approach solver is left untouched.
 */
export function sweptMovingBallPlayerContact(
  ballStartX: number,
  ballStartZ: number,
  ballEndX: number,
  ballEndZ: number,
  playerStartX: number,
  playerStartZ: number,
  playerEndX: number,
  playerEndZ: number,
  radius: number,
): { fraction: number; distance: number } | null {
  if (
    !Number.isFinite(ballStartX) ||
    !Number.isFinite(ballStartZ) ||
    !Number.isFinite(ballEndX) ||
    !Number.isFinite(ballEndZ) ||
    !Number.isFinite(playerStartX) ||
    !Number.isFinite(playerStartZ) ||
    !Number.isFinite(playerEndX) ||
    !Number.isFinite(playerEndZ) ||
    !Number.isFinite(radius) ||
    radius <= 0 ||
    radius > 3
  )
    return null;

  const rx = ballStartX - playerStartX;
  const rz = ballStartZ - playerStartZ;
  const dx = ballEndX - ballStartX - (playerEndX - playerStartX);
  const dz = ballEndZ - ballStartZ - (playerEndZ - playerStartZ);
  const a = dx * dx + dz * dz;
  const c = rx * rx + rz * rz - radius * radius;
  if (!Number.isFinite(a) || !Number.isFinite(c)) return null;
  // An overlap at the start of the tick has already entered the collider.
  if (c <= 0) return { fraction: 0, distance: Math.hypot(rx, rz) };
  if (a <= 1e-12) return null;

  const b = 2 * (rx * dx + rz * dz);
  const discriminant = b * b - 4 * a * c;
  if (!Number.isFinite(discriminant) || discriminant < 0) return null;
  const fraction = (-b - Math.sqrt(discriminant)) / (2 * a);
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) return null;
  const distance = Math.hypot(rx + dx * fraction, rz + dz * fraction);
  return Number.isFinite(distance) ? { fraction, distance } : null;
}

/** First playable contact inside a moving defender's horizontal reach and height range. */
export function sweptPlayableBallContact(
  start: { x: number; z: number; height: number },
  end: { x: number; z: number; height: number },
  playerStartX: number,
  playerStartZ: number,
  playerEndX: number,
  playerEndZ: number,
  radius: number,
  maxHeight: number,
) {
  const rise = end.height - start.height;
  if (!Number.isFinite(rise) || !Number.isFinite(maxHeight) || maxHeight <= 0) return null;
  let enter = 0;
  let exit = 1;
  if (rise === 0) {
    if (start.height < 0 || start.height > maxHeight) return null;
  } else {
    const atGround = -start.height / rise;
    const atReach = (maxHeight - start.height) / rise;
    enter = Math.max(0, Math.min(atGround, atReach));
    exit = Math.min(1, Math.max(atGround, atReach));
    if (enter > exit) return null;
  }

  // In the defender's frame both trajectories become one relative segment.
  // Clip that segment to playable heights before asking for first entry.
  const x = start.x - playerStartX;
  const z = start.z - playerStartZ;
  const dx = end.x - playerEndX - x;
  const dz = end.z - playerEndZ - z;
  const hit = sweptMovingBallPlayerContact(
    x + dx * enter,
    z + dz * enter,
    x + dx * exit,
    z + dz * exit,
    0,
    0,
    0,
    0,
    radius,
  );
  return hit ? enter + (exit - enter) * hit.fraction : null;
}

export interface ShotKinematicsInput {
  technique: ShotTechnique;
  distGoal: number;
  shooterZ: number;
  attackDir: 1 | -1;
  targetH: number;
  basePower: number;
  spinNoise: number;
}

/**
 * Revision 9 shot ballistics: driven long strikes dip under the bar, placed
 * curlers bend inward from wide angles, and chips preserve clean parabolic arc.
 */
export function refinedShotKinematics(input: ShotKinematicsInput): {
  power: number;
  vy: number;
  spin: number;
} {
  const profile = shotProfile(input.technique);
  const dist = clamp(input.distGoal, 1, 80);
  const shooterZ = clamp(input.shooterZ, -40, 40);
  const dir: 1 | -1 = input.attackDir === -1 ? -1 : 1;
  const targetH = clamp(input.targetH, 0.2, 6);
  const basePower = clamp(input.basePower, 8, 42);
  const spinNoise = clamp(input.spinNoise, -0.5, 0.5);

  let power = basePower;
  let dipBias = 0;
  let spinBias = 0;

  if (input.technique === "shotPower" && dist > 18) {
    power = clamp(basePower * 1.04, 8, 42);
    dipBias = -0.26 * clamp((dist - 18) / 14, 0, 1);
  } else if (input.technique === "shotPlaced") {
    const angleWeight = clamp(Math.abs(shooterZ) / 14, 0.25, 1);
    const curlSign = shooterZ >= 0 ? -1 : 1;
    // Home attacks +x (clockwise/left curl is +z/-z via (-vz, vx) Magnus);
    // mirror with attackDir so wide curlers bend inward toward the far post.
    spinBias = curlSign * dir * 1.45 * angleWeight;
    dipBias = 0.08;
  } else if (input.technique === "volley") {
    power = clamp(basePower * 1.02, 8, 42);
    dipBias = -0.18;
  }

  const flight = Math.max(0.15, dist / power);
  const vy = clamp((targetH - 0.25) / flight + 4.905 * flight + dipBias, -2, 24);
  const baseSpin = spinNoise * (dist > 20 ? 7 : 3) * profile.spin;
  const spin = clamp(baseSpin + spinBias * profile.spin, -10, 10);
  return { power, vy, spin };
}

/**
 * Revision 9 turf bounce coupling: wet grass skips low driven balls forward,
 * while dry heat slows skid slightly with a livelier vertical rebound.
 */
export function turfBounceResponse(
  vx: number,
  vz: number,
  vy: number,
  weather: WeatherKind,
  baseBounce: number,
  baseSkid: number,
): { vx: number; vz: number; vy: number } {
  const safeVx = clamp(vx, -45, 45);
  const safeVz = clamp(vz, -45, 45);
  const safeVy = clamp(vy, -30, 30);
  if (safeVy >= -0.6) return { vx: safeVx, vz: safeVz, vy: 0 };

  const bounce = clamp(baseBounce, 0.1, 0.9);
  const skid = clamp(baseSkid, 0.4, 0.99);
  const planar = Math.hypot(safeVx, safeVz);

  if (weather === "rain") {
    const lowFastSkip = -safeVy < 4.5 && planar > 8;
    const effSkid = lowFastSkip ? clamp(skid + 0.04, 0.4, 0.97) : skid;
    const effBounce = lowFastSkip ? bounce * 0.86 : bounce;
    return {
      vx: safeVx * effSkid,
      vz: safeVz * effSkid,
      vy: -safeVy * effBounce,
    };
  }
  if (weather === "heat") {
    const effSkid = clamp(skid - 0.03, 0.6, 0.9);
    const effBounce = clamp(bounce + 0.04, 0.1, 0.72);
    return {
      vx: safeVx * effSkid,
      vz: safeVz * effSkid,
      vy: -safeVy * effBounce,
    };
  }
  return {
    vx: safeVx * skid,
    vz: safeVz * skid,
    vy: -safeVy * bounce,
  };
}

/** Weather-coupled ground-pass arrival speed so wet passes don't race into touch. */
export function wetPassArrivalSpeed(weather: WeatherKind, distance: number): number {
  const d = clamp(distance, 0, 35);
  if (weather === "rain") return 5.1 + d * 0.03;
  if (weather === "heat") return 6.4 + d * 0.025;
  return 6;
}

export interface ParryReboundInput {
  crossingZ: number;
  gkZ: number;
  attackDir: 1 | -1;
  shotSpeed: number;
  gkDefending: number;
  gkPhysical: number;
  angleNoise: number;
  speedNoise: number;
  bounceNoise: number;
}

/**
 * Revision 9 keeper parry: skilled keepers push saves wide away from the
 * six-yard danger zone rather than back down the central corridor.
 */
export function parryReboundVector(input: ParryReboundInput): {
  vx: number;
  vz: number;
  vy: number;
} {
  const dir: 1 | -1 = input.attackDir === -1 ? -1 : 1;
  const crossingZ = clamp(input.crossingZ, -12, 12);
  const gkZ = clamp(input.gkZ, -12, 12);
  const lateralOffset = crossingZ - gkZ;
  const angleNoise = clamp(input.angleNoise, -0.5, 0.5);
  const speedNoise = clamp(input.speedNoise, 0, 1);
  const bounceNoise = clamp(input.bounceNoise, 0, 1);
  const sideSign =
    Math.abs(lateralOffset) > 0.05
      ? Math.sign(lateralOffset)
      : Math.abs(crossingZ) > 0.05
        ? Math.sign(crossingZ)
        : angleNoise >= 0
          ? 1
          : -1;
  const skill = clamp(input.gkDefending, 35, 99) / 100;
  const angle = clamp(0.52 + skill * 0.42 + angleNoise * 0.45, 0.2, 1.18);
  const speed = parryReboundSpeed(6 + speedNoise * 7, input.shotSpeed, input.gkPhysical);
  return {
    vx: -dir * Math.cos(angle) * speed,
    vz: sideSign * Math.sin(angle) * speed,
    vy: 1.6 + bounceNoise * 1.9,
  };
}

/* ------------------------------------------------------------------------ *
 * Revision 10: one flight, rolling, bounce and goal frame for both engines. *
 * ------------------------------------------------------------------------ */

const BALL_RADIUS = 0.12;
/** Drawn posts and crossbar are 12 cm wide. */
const GOAL_FRAME_RADIUS = 0.06;
/** Law 10: the whole ball has to be over the line. */
export const GOAL_PLANE_X = FIELD_X + BALL_RADIUS;
/** Keepers meet shots in front of the line, so a parried ball stays in play. */
export const SAVE_PLANE_X = 50.9;
/** Seconds the ball stays live in the net before the restart. */
export const GOAL_FLOW_SECONDS = 3;

const GRAVITY = 9.81;
const FRAME_CONTACT_RADIUS = BALL_RADIUS + GOAL_FRAME_RADIUS;
/** Match wind is a 0-2.2 strength; this turns it into metres per second. */
const WIND_SPEED = 4.5;
const LINEAR_DRAG = 0.16;
const QUADRATIC_DRAG = 0.0055;
const ROLLING_STOP = 0.35;
/** Spin left after the ball strikes a post or the bar. */
const FRAME_SPIN_KEPT = 0.3;
const TURF: Readonly<Record<WeatherKind, { roll: number; bounce: number; grip: number }>> = {
  clear: { roll: 1, bounce: 0.6, grip: 0.38 },
  rain: { roll: 0.7, bounce: 0.52, grip: 0.24 },
  heat: { roll: 1.3, bounce: 0.64, grip: 0.44 },
};

export interface BallFlight {
  x: number;
  z: number;
  height: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
}

export interface BallPoint {
  x: number;
  z: number;
  height: number;
}

/** Air drag, wind and curve. `out` is reused because this runs every substep. */
function ballAirAcceleration(
  vx: number,
  vy: number,
  vz: number,
  spin: number,
  windX: number,
  windZ: number,
  out: { x: number; y: number; z: number },
): void {
  // Drag acts on the speed through the air, so the same term carries the wind.
  const rx = vx - windX * WIND_SPEED;
  const rz = vz - windZ * WIND_SPEED;
  const drag = LINEAR_DRAG + QUADRATIC_DRAG * Math.sqrt(rx * rx + vy * vy + rz * rz);
  out.x = -drag * rx;
  out.y = -drag * vy;
  out.z = -drag * rz;
  const planar = Math.sqrt(vx * vx + vz * vz);
  if (spin === 0 || planar <= 0.01) return;
  const curve = (spin * Math.min(1.4, planar / 25)) / planar;
  out.x -= vz * curve;
  out.z += vx * curve;
}

function ballSpinDecay(dt: number): number {
  return Math.exp(-0.4 * dt);
}

function ballRollsOnTurf(height: number, vy: number): boolean {
  return height <= BALL_RADIUS + 0.006 && Math.abs(vy) < 0.5;
}

/** Rolling loses speed at a steady rate, so the ball really comes to rest. */
function rollingSpeedAfter(speed: number, weather: WeatherKind, dt: number): number {
  const next =
    speed - (TURF[weather].roll + LINEAR_DRAG * speed + QUADRATIC_DRAG * speed * speed) * dt;
  return next < ROLLING_STOP ? 0 : next;
}

/** Turf grips the contact patch: it brakes the slide and lets side spin bite. */
function turfBounceWithSpin(
  vx: number,
  vz: number,
  vy: number,
  spin: number,
  weather: WeatherKind,
): { vx: number; vz: number; vy: number; spin: number } {
  if (vy >= -0.6) return { vx, vz, vy: 0, spin };
  const turf = TURF[weather];
  const planar = Math.sqrt(vx * vx + vz * vz);
  const side = planar > 0.01 ? (0.27 * spin) / planar : 0;
  // Small hops press the turf lightly, so each one brakes less than the first.
  const grip = turf.grip * Math.min(1, -vy / 6);
  return {
    vx: vx - (vx + vz * side) * grip,
    vz: vz - (vz - vx * side) * grip,
    vy: -vy * turf.bounce,
    spin: spin * 0.6,
  };
}

export interface GoalFrameContact extends BallPoint {
  part: "post" | "bar";
}

interface FrameHit {
  fraction: number;
  part: "post" | "bar";
  nx: number;
  ny: number;
  nz: number;
}

/** Earliest time a point moving p -> p + d comes within `radius` of the origin. */
function sweptCircle(p: number, q: number, dp: number, dq: number, radius: number): number | null {
  const a = dp * dp + dq * dq;
  const b = p * dp + q * dq;
  // Moving away, or not moving: nothing left to hit.
  if (a < 1e-12 || b >= 0) return null;
  const c = p * p + q * q - radius * radius;
  if (c <= 0) return 0;
  const discriminant = b * b - a * c;
  if (discriminant < 0) return null;
  const t = (-b - Math.sqrt(discriminant)) / a;
  return t <= 1 ? t : null;
}

/** First contact of a straight ball segment with either goal's posts or bar. */
export function sweptGoalFrameContact(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
): FrameHit | null {
  const near = FIELD_X - 0.3;
  if (Math.abs(ax) < near && Math.abs(bx) < near) return null;
  const lineX = bx < 0 ? -FIELD_X : FIELD_X;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  let best: FrameHit | null = null;
  for (const postZ of [-GOAL_Z, GOAL_Z]) {
    const t = sweptCircle(ax - lineX, az - postZ, dx, dz, FRAME_CONTACT_RADIUS);
    if (t === null || (best && t >= best.fraction)) continue;
    if (ay + dy * t > GOAL_H + GOAL_FRAME_RADIUS) continue;
    best = {
      fraction: t,
      part: "post",
      nx: (ax + dx * t - lineX) / FRAME_CONTACT_RADIUS,
      ny: 0,
      nz: (az + dz * t - postZ) / FRAME_CONTACT_RADIUS,
    };
  }
  const t = sweptCircle(ax - lineX, ay - GOAL_H, dx, dy, FRAME_CONTACT_RADIUS);
  if (t !== null && (!best || t < best.fraction) && Math.abs(az + dz * t) <= GOAL_Z)
    best = {
      fraction: t,
      part: "bar",
      nx: (ax + dx * t - lineX) / FRAME_CONTACT_RADIUS,
      ny: (ay + dy * t - GOAL_H) / FRAME_CONTACT_RADIUS,
      nz: 0,
    };
  return best;
}

const airAcceleration = { x: 0, y: 0, z: 0 };

/**
 * Advance a free ball in place and return the first post or crossbar it hit.
 * Both engines call this, so the server and the browser agree on every bounce.
 */
export function advanceFreeBall(
  ball: BallFlight,
  dt: number,
  weather: WeatherKind,
  windX: number,
  windZ: number,
): GoalFrameContact | null {
  const steps = highFidelitySubsteps(dt);
  const h = dt / steps;
  const spinKept = ballSpinDecay(h);
  let contact: GoalFrameContact | null = null;
  for (let step = 0; step < steps; step += 1) {
    applyBallForces(ball, h, weather, windX, windZ);
    ball.spin *= spinKept;
    const nx = ball.x + ball.vx * h;
    const ny = ball.height + ball.vy * h;
    const nz = ball.z + ball.vz * h;
    const hit = sweptGoalFrameContact(ball.x, ball.height, ball.z, nx, ny, nz);
    if (hit) {
      ball.x += (nx - ball.x) * hit.fraction;
      ball.height += (ny - ball.height) * hit.fraction;
      ball.z += (nz - ball.z) * hit.fraction;
      const push = 1.6 * (ball.vx * hit.nx + ball.vy * hit.ny + ball.vz * hit.nz);
      ball.vx -= push * hit.nx;
      ball.vy -= push * hit.ny;
      ball.vz -= push * hit.nz;
      ball.spin *= FRAME_SPIN_KEPT;
      contact ??= { part: hit.part, x: ball.x, z: ball.z, height: ball.height };
    } else {
      ball.x = nx;
      ball.height = ny;
      ball.z = nz;
    }
    if (ball.height > BALL_RADIUS) continue;
    ball.height = BALL_RADIUS;
    if (ball.vy < 0) {
      const bounced = turfBounceWithSpin(ball.vx, ball.vz, ball.vy, ball.spin, weather);
      ball.vx = bounced.vx;
      ball.vy = bounced.vy;
      ball.vz = bounced.vz;
      ball.spin = bounced.spin;
    }
  }
  return contact;
}

/** Rolling on turf, or gravity and air, for one substep. Gravity is included. */
function applyBallForces(
  ball: { height: number; vx: number; vy: number; vz: number; spin: number },
  h: number,
  weather: WeatherKind,
  windX: number,
  windZ: number,
): void {
  if (ballRollsOnTurf(ball.height, ball.vy)) {
    const speed = Math.sqrt(ball.vx * ball.vx + ball.vz * ball.vz);
    const kept = speed > 0 ? rollingSpeedAfter(speed, weather, h) / speed : 0;
    ball.vx *= kept;
    ball.vz *= kept;
    ball.vy = 0;
    return;
  }
  ballAirAcceleration(ball.vx, ball.vy, ball.vz, ball.spin, windX, windZ, airAcceleration);
  ball.vx += airAcceleration.x * h;
  ball.vy += (airAcceleration.y - GRAVITY) * h;
  ball.vz += airAcceleration.z * h;
}

/** Where a free ball went fully over the line between the posts, if it did. */
export function goalMouthCrossing(
  previous: BallPoint,
  ball: BallPoint,
): { end: 1 | -1; z: number; height: number } | null {
  const end = ball.x < 0 ? -1 : 1;
  if (ball.x * end < GOAL_PLANE_X || previous.x * end >= GOAL_PLANE_X) return null;
  const fraction = (end * GOAL_PLANE_X - previous.x) / (ball.x - previous.x);
  const z = previous.z + (ball.z - previous.z) * fraction;
  const height = previous.height + (ball.height - previous.height) * fraction;
  return Math.abs(z) < GOAL_Z && height < GOAL_H ? { end, z, height } : null;
}

/** Contact point on the keeper's plane, or null while the ball is short of it. */
export function savePlaneContact(
  previous: BallPoint,
  ball: BallPoint,
  dir: number,
): BallPoint | null {
  if (ball.x * dir < SAVE_PLANE_X) return null;
  // A shot struck from beyond the plane is met where it started.
  if (previous.x * dir >= SAVE_PLANE_X) return { ...previous };
  const fraction = (dir * SAVE_PLANE_X - previous.x) / (ball.x - previous.x);
  return {
    x: dir * SAVE_PLANE_X,
    z: previous.z + (ball.z - previous.z) * fraction,
    height: previous.height + (ball.height - previous.height) * fraction,
  };
}

/** Keep a scored ball inside the net: it is caught at the back and drops. */
export function confineBallToNet(ball: BallFlight, end: number): void {
  const back = FIELD_X + 1.76;
  if (ball.x * end > back) {
    ball.x = end * back;
    if (ball.vx * end > 0) {
      ball.vx *= -0.05;
      ball.vz *= 0.35;
      ball.vy *= 0.5;
    }
  } else if (ball.x * end < GOAL_PLANE_X) {
    ball.x = end * GOAL_PLANE_X;
    if (ball.vx * end < 0) ball.vx = 0;
  }
  if (Math.abs(ball.z) > 3.56) {
    ball.z = Math.sign(ball.z) * 3.56;
    ball.vz *= -0.12;
  }
  if (ball.height > 2.34) {
    ball.height = 2.34;
    if (ball.vy > 0) ball.vy *= -0.1;
  }
}

/**
 * Aim a strike so that curve, drag and wind carry it through the target point.
 * The ball's own velocity gives the horizontal power, which is kept, and a
 * first guess of the lift. Null means it cannot get there.
 */
export function planLaunch(
  ball: BallFlight,
  target: BallPoint,
  windX: number,
  windZ: number,
): { vx: number; vy: number; vz: number; flight: number } | null {
  const distance = Math.sqrt((target.x - ball.x) ** 2 + (target.z - ball.z) ** 2);
  const power = Math.sqrt(ball.vx * ball.vx + ball.vz * ball.vz);
  if (distance < 0.6 || !(power > 4)) return null;
  // Work along the line of the strike: "forward" to the target, "side" across.
  const fx = (target.x - ball.x) / distance;
  const fz = (target.z - ball.z) / distance;
  const h = 1 / 150;
  const spinKept = ballSpinDecay(h);
  let aimSide = 0;
  let vy = ball.vy;
  for (let pass = 0; ; pass += 1) {
    const scale = power / Math.sqrt(distance * distance + aimSide * aimSide);
    const vx = (fx * distance - fz * aimSide) * scale;
    const vz = (fz * distance + fx * aimSide) * scale;
    const ahead = { ...ball, vx, vy, vz };
    let flight = 0;
    let before = 0;
    let side = 0;
    let height = ball.height;
    for (;;) {
      if (flight > 6) return null;
      ballAirAcceleration(ahead.vx, ahead.vy, ahead.vz, ahead.spin, windX, windZ, airAcceleration);
      ahead.vx += airAcceleration.x * h;
      ahead.vy += (airAcceleration.y - GRAVITY) * h;
      ahead.vz += airAcceleration.z * h;
      ahead.spin *= spinKept;
      ahead.x += ahead.vx * h;
      ahead.z += ahead.vz * h;
      ahead.height += ahead.vy * h;
      flight += h;
      const dx = ahead.x - ball.x;
      const dz = ahead.z - ball.z;
      const forward = dx * fx + dz * fz;
      const across = dz * fx - dx * fz;
      if (forward >= distance) {
        const part = (distance - before) / (forward - before);
        side += (across - side) * part;
        height += (ahead.height - height) * part;
        break;
      }
      before = forward;
      side = across;
      height = ahead.height;
    }
    const missHeight = target.height - height;
    if (Math.abs(side) < 0.02 && Math.abs(missHeight) < 0.02) return { vx, vy, vz, flight };
    if (pass === 4) return Math.abs(side) < 0.5 ? { vx, vy, vz, flight } : null;
    aimSide -= side;
    vy = clamp(vy + missHeight / flight, -2, 24);
  }
}

/** Strike a ground pass so it still has pace when it reaches the receiver. */
export function planGroundPassLaunch(
  distance: number,
  weather: WeatherKind,
): { power: number; flight: number; reachable: boolean } {
  const steps = Math.max(1, Math.round(clamp(distance, 0, 60) / 0.25));
  let speed = 10 + 0.15 * clamp(distance, 0, 60);
  let flight = 0;
  for (let step = 0; step < steps; step += 1) {
    const brake = TURF[weather].roll + LINEAR_DRAG * speed + QUADRATIC_DRAG * speed * speed;
    const earlier = Math.sqrt(speed * speed + 2 * brake * 0.25);
    flight += 0.5 / (speed + earlier);
    speed = earlier;
  }
  return { power: Math.min(29, speed), flight, reachable: speed <= 29 };
}
