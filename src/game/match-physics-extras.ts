/**
 * Deterministic physics refinements for the 3D match.
 *
 * Pure functions only (no randomness, no React/three): MatchSim and the Rapier
 * ball authority call them with values they already own, so seeds, replays and
 * server re-simulation stay reproducible.
 */
import type { WeatherKind } from "./sim-rules";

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
