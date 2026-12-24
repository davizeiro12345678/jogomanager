/**
 * Deterministic positional play for opt-in CPU sides. Roles are assigned once
 * per side from the same pre-movement snapshot, not independently by each
 * athlete. No cache or RNG is needed when restoring a replay checkpoint.
 */
import type { Side, SimPlayer } from "./sim-contracts";
import { defensiveLineX, FIELD_X, FIELD_Z } from "./sim-rules";

type Point = { x: number; z: number };
type Athlete = Pick<
  SimPlayer,
  | "id"
  | "side"
  | "pos"
  | "sentOff"
  | "x"
  | "z"
  | "vx"
  | "vz"
  | "slotZ"
  | "pace"
  | "defending"
  | "stamina"
>;
type Role = Point & { id: string; sprint: number };
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const squareDistance = (p: Point, x: number, z: number) => (p.x - x) ** 2 + (p.z - z) ** 2;

function eligible(p: Athlete, side: Side): boolean {
  return p.side === side && p.pos !== "GK" && !p.sentOff;
}

export type DefensiveShape = {
  press: Role | undefined;
  screen: Role | undefined;
  ballZ: number;
  dir: 1 | -1;
  depth: number;
  underPressure: boolean;
};

/**
 * One athlete approaches from goal side; a different one guards the
 * highest-danger inside lane. The back line is only asked to step into the
 * pressure in its own defensive third, never merely because it is nearby.
 */
export function planDefensiveShape(
  players: readonly Athlete[],
  side: Side,
  carrier: Athlete,
  pressLevel: number,
  minute: number,
  goalDifference: number,
  revision: 3 | 4 = 3,
): DefensiveShape {
  const dir = side === "home" ? 1 : -1;
  const carrierDepth = carrier.x * dir;
  const deep = carrierDepth < -FIELD_X * 0.58;
  const chasing = minute >= 72 && goalDifference < 0;
  const protecting = minute >= 70 && goalDifference > 0;
  const pressure = clamp(pressLevel, 0, 2);
  const pressTrigger =
    revision === 4 && (Math.abs(carrier.z) > FIELD_Z * 0.56 || carrier.vx * dir > 1.4);
  const range =
    11 + pressure * 3.5 + (chasing ? 3 : 0) - (protecting ? 2 : 0) + (pressTrigger ? 3.5 : 0);
  const x = carrier.x + clamp(carrier.vx * 0.18, -1.25, 1.25) - dir * 0.75;
  const z = carrier.z + clamp(carrier.vz * 0.18, -1.25, 1.25);
  let press: Role | undefined;
  let underPressure = false;
  let score = Infinity;
  for (const p of players) {
    if (!eligible(p, side) || p.stamina < 14) continue;
    const dist2 = squareDistance(p, x, z);
    if (dist2 > range * range) continue;
    const committed = (x - p.x) * p.vx + (z - p.z) * p.vz > 3;
    const fitness = (p.pace + p.stamina) * 0.015;
    // Preserve the line if a midfielder can get there almost as quickly.
    const value =
      Math.sqrt(dist2) +
      (p.pos === "DF" && !deep ? 6.5 : 0) -
      (committed ? 1.35 : 0) -
      fitness -
      p.defending * 0.013;
    if (value < score) {
      score = value;
      press = {
        id: p.id,
        x,
        z,
        sprint: pressTrigger ? 1.26 : pressure === 0 ? 1.12 : 1.22,
      };
      underPressure = dist2 < 5.5 * 5.5;
    }
  }

  // Infer the most dangerous outlet from visible opponent positions. A
  // receiver heading toward our goal inside the pitch is more dangerous.
  let threat: Athlete | undefined;
  let bestThreat = -Infinity;
  for (const q of players) {
    if (q.id === carrier.id || !eligible(q, carrier.side)) continue;
    const advance = (carrier.x - q.x) * dir;
    const dist2 = squareDistance(q, carrier.x, carrier.z);
    if (advance < -4 || dist2 < 16 || dist2 > 28 * 28) continue;
    const danger = advance * 1.1 - Math.abs(q.z) * 0.48 - Math.sqrt(dist2) * 0.32;
    if (danger > bestThreat) {
      bestThreat = danger;
      threat = q;
    }
  }
  // Use an inside pocket even when all passing options are too distant.
  const laneX = threat ? carrier.x * 0.53 + threat.x * 0.47 : carrier.x - dir * 5.5;
  const laneZ = threat ? carrier.z * 0.53 + threat.z * 0.47 : carrier.z * 0.64;
  let screen: Role | undefined;
  score = Infinity;
  for (const p of players) {
    if (!eligible(p, side) || p.id === press?.id || p.pos === "FW" || p.stamina < 12) continue;
    if (p.pos === "DF" && !deep) continue;
    const dist2 = squareDistance(p, laneX, laneZ);
    if (dist2 > 14 * 14) continue;
    const value = dist2 - p.defending * 0.24 + (p.pos === "DF" ? 10 : 0);
    if (value < score) {
      score = value;
      screen = { id: p.id, x: laneX - dir * 0.65, z: laneZ, sprint: 1.12 };
    }
  }
  return { press, screen, ballZ: carrier.z, dir, depth: deep ? 1 : 0, underPressure };
}

export function defendAsUnit(
  p: Athlete,
  shape: DefensiveShape,
  x: number,
  z: number,
): Point & { sprint: number } {
  if (p.id === shape.press?.id) return shape.press;
  if (p.id === shape.screen?.id) return shape.screen;
  // Slide across as a block without vacating the weak side or sending the
  // whole midfield toward one point (especially visible near the touchline).
  const weakSide = Math.abs(shape.ballZ) > 9 && p.slotZ * shape.ballZ < -2;
  const lateral = clamp((shape.ballZ - z) * (weakSide ? 0.045 : 0.12), -2.8, 2.8);
  const depth = p.pos === "DF" ? shape.depth * 1.6 : 0;
  return { x: x - shape.dir * depth, z: z + lateral, sprint: 1 };
}

export type AttackingShape = {
  outlet: Role | undefined;
  switch: Role | undefined;
  runner: Role | undefined;
  overlap?: Role | undefined;
  onsideLine: number;
  dir: 1 | -1;
  canOverlap: boolean;
  flank: 1 | -1;
};

export function planAttackingShape(
  players: readonly Athlete[],
  side: Side,
  holder: Athlete,
  ballX: number,
  minute: number,
  goalDifference: number,
  attackingWidth: number,
  revision: 3 | 4 = 3,
): AttackingShape {
  const dir = side === "home" ? 1 : -1;
  // Never constrain a runner to retreat into its own half just to be onside.
  const onsideLine = Math.max(1.2, defensiveLineX(players, side, 2) * dir, ballX * dir);
  const flank = holder.z >= 0 ? 1 : -1;
  const protect = minute >= 73 && goalDifference > 0;
  const safeX = clamp(holder.x * dir - 7.5, -FIELD_X + 3, onsideLine - 1.2) * dir;
  const safeZ = clamp(holder.z - flank * 8, -FIELD_Z + 4, FIELD_Z - 4);
  const switchZ = -flank * (FIELD_Z * (0.6 + clamp(attackingWidth, 0, 2) * 0.09));
  const switchX = Math.min(holder.x * dir + (protect ? 0 : 5.5), onsideLine - 2.2) * dir;
  const forwardX = Math.min(onsideLine - 1.2, holder.x * dir + 19, FIELD_X - 3) * dir;
  const forwardZ = clamp(holder.z * 0.32 - flank * 5.5, -FIELD_Z + 3, FIELD_Z - 3);
  const overlapEnabled =
    revision === 4 && !protect && holder.pos !== "DF" && Math.abs(holder.z) < FIELD_Z * 0.78;
  const overlapX =
    clamp(Math.min(onsideLine - 1.5, holder.x * dir + 15), -FIELD_X + 4, FIELD_X - 3) * dir;
  const overlapZ = flank * (FIELD_Z * 0.84);
  let outlet: Role | undefined;
  let stretch: Role | undefined;
  let runner: Role | undefined;
  let overlap: Role | undefined;
  let outletScore = Infinity;
  let stretchScore = Infinity;
  let runnerScore = Infinity;
  let overlapScore = Infinity;
  for (const p of players) {
    if (!eligible(p, side) || p.id === holder.id || p.stamina < 16) continue;
    if (p.pos === "MF" && Math.abs(p.slotZ) < 0.55) {
      const score = squareDistance(p, safeX, safeZ);
      if (score < 24 * 24 && score < outletScore) {
        outlet = { id: p.id, x: safeX, z: safeZ, sprint: 1.06 };
        outletScore = score;
      }
    }
    if (p.pos !== "DF" && p.slotZ * flank < -0.55) {
      const score = squareDistance(p, switchX, switchZ);
      if (score < 29 * 29 && score < stretchScore) {
        stretch = { id: p.id, x: switchX, z: switchZ, sprint: 1.12 };
        stretchScore = score;
      }
    }
    // The run is only credible if there is playable space ahead of the ball.
    if (p.pos === "FW" && p.slotZ * flank >= -0.55 && (forwardX - holder.x) * dir > 5) {
      const score = squareDistance(p, forwardX, forwardZ) - p.pace * 0.52;
      if (score < 24 * 24 && score < runnerScore) {
        runner = { id: p.id, x: forwardX, z: forwardZ, sprint: protect ? 1.06 : 1.18 };
        runnerScore = score;
      }
    }
    if (
      overlapEnabled &&
      p.pos === "DF" &&
      p.slotZ * flank > 0.45 &&
      p.stamina >= 35 &&
      (overlapX - p.x) * dir > -2
    ) {
      const score = squareDistance(p, overlapX, overlapZ) - p.pace * 0.45;
      if (score < 32 * 32 && score < overlapScore) {
        overlap = { id: p.id, x: overlapX, z: overlapZ, sprint: 1.21 };
        overlapScore = score;
      }
    }
  }
  return {
    outlet,
    switch: stretch,
    runner,
    ...(overlap ? { overlap } : {}),
    onsideLine,
    dir,
    canOverlap: !protect,
    flank,
  };
}

export function attackAsUnit(
  p: Athlete,
  shape: AttackingShape,
  x: number,
  z: number,
  sprint: number,
): Point & { sprint: number } {
  const role =
    p.id === shape.outlet?.id
      ? shape.outlet
      : p.id === shape.switch?.id
        ? shape.switch
        : p.id === shape.runner?.id
          ? shape.runner
          : p.id === shape.overlap?.id
            ? shape.overlap
            : undefined;
  if (role) return role;
  // Brake before the offside line, allowing for advancing inertia.
  const braking = Math.max(0, p.vx * shape.dir - 1) * 0.22;
  const targetX =
    p.pos === "DF" ? x : Math.min(x * shape.dir, shape.onsideLine - 1.4 - braking) * shape.dir;
  const targetZ = shape.overlap && p.pos === "MF" && p.slotZ * shape.flank > 0.45 ? z * 0.72 : z;
  return { x: targetX, z: targetZ, sprint };
}

type BallDecisionContext = {
  pressingDistance: number;
  ownDepth: number;
  mentality: number;
  minute: number;
  goalDifference: number;
  holderZ: number;
  revision?: 3 | 4;
};

export function buildPassPriorities(context: BallDecisionContext) {
  const underPressure = clamp((5 - context.pressingDistance) / 4, 0, 1);
  const inOwnThird = context.ownDepth < -FIELD_X * 0.42;
  const chasing = context.minute >= 72 && context.goalDifference < 0;
  const protecting = context.minute >= 72 && context.goalDifference > 0;
  const v4 = context.revision === 4;
  return {
    progression:
      0.45 +
      clamp(context.mentality, 0, 4) * 0.075 +
      (chasing ? (v4 ? 0.28 : 0.23) : 0) -
      (protecting ? 0.17 : 0),
    safety: 2.25 + (inOwnThird ? 0.9 : 0) + underPressure * 0.6 + (protecting ? 0.75 : 0),
    recycling: underPressure * (inOwnThird || protecting ? 3.3 : 1.85),
    flank: Math.abs(context.holderZ) > FIELD_Z * 0.47 ? Math.sign(context.holderZ) : 0,
    ...(v4 ? { spaceWeight: chasing ? 0.48 : protecting ? 0.18 : 0.42 } : {}),
  };
}

type PassingOption = {
  forward: number;
  receiverZ: number;
  forwardVelocity: number;
  cover: number;
  risk: number;
  distance: number;
};

/** Values lane quality, not a receiver's nominal position or future RNG. A
 * long switch is attractive only when it leaves pressure on the other flank. */
export function scorePassChoice(
  priorities: ReturnType<typeof buildPassPriorities>,
  option: PassingOption,
): number {
  const open = clamp((option.cover - 1.4) / 5, 0, 1);
  const clean = clamp(1 - option.risk / 6.5, 0, 1);
  const switchPlay =
    priorities.flank * option.receiverZ < -FIELD_Z * 0.32 &&
    option.forward > -7 &&
    option.distance < 42
      ? 5.4 * open * clean
      : 0;
  const support =
    option.forward >= -12 && option.forward < 2 && option.distance < 20
      ? priorities.recycling * open * clean
      : 0;
  const spaceWeight = priorities.spaceWeight ?? 0.33;
  const runningIntoSpace =
    option.forward > 2 ? clamp(option.forwardVelocity, 0, 6) * open * clean * spaceWeight : 0;
  return (
    option.forward * priorities.progression +
    Math.min(10, option.cover) * 1.36 -
    Math.max(0, option.distance - 13) * 0.56 -
    option.distance * 0.22 -
    option.risk * priorities.safety +
    switchPlay +
    support +
    runningIntoSpace
  );
}

/**
 * Revision 4 keeper angle bisector: narrows 1v1 central shots while protecting
 * the near post on wide deliveries without leaving the goal exposed.
 */
export function keeperTargetPosition(
  ownGoalX: number,
  attackDir: 1 | -1,
  ballX: number,
  ballZ: number,
  goalHalfWidth: number,
): { x: number; z: number } {
  const ballToGoal = Math.abs(ballX - ownGoalX);
  const centralNarrow = Math.abs(ballZ) < 12 && ballToGoal < 24 ? 1.15 : 1;
  const stepOut = clamp((24 - ballToGoal) * 0.44 * centralNarrow, 0.4, 9.5);
  const angleRatio = clamp(Math.abs(ballZ) / Math.max(2, ballToGoal + 1.5), 0, 1.4);
  const targetZ = clamp(
    Math.sign(ballZ) * angleRatio * (goalHalfWidth * 0.78),
    -goalHalfWidth + 0.42,
    goalHalfWidth - 0.42,
  );
  return {
    x: ownGoalX + attackDir * stepOut,
    z: targetZ,
  };
}
