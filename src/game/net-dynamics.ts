const WIND_PHASE_STEP = 1.7 / 120;
const WIND_PHASE_SIN_STEP = Math.sin(WIND_PHASE_STEP);
const WIND_PHASE_COS_STEP = Math.cos(WIND_PHASE_STEP);

/** Bounded presentation-only cloth. Fixed edges and double buffering keep the
 * wave isotropic and stable at any render rate; no values enter the match save. */
export class NetDynamics {
  readonly displacement: Float32Array;
  private velocity: Float32Array;
  private next: Float32Array;
  // Stable spatial phase for the breeze. Two trigonometric calls per simulation
  // substep replace hundreds of per-vertex Math.sin calls per cloth panel.
  private readonly windSin: Float64Array;
  private readonly windCos: Float64Array;
  private accumulator = 0;
  constructor(
    readonly cols: number,
    readonly rows: number,
    private readonly fixedWindPhase = false,
  ) {
    const size = (cols + 1) * (rows + 1);
    this.displacement = new Float32Array(size);
    this.velocity = new Float32Array(size);
    this.next = new Float32Array(size);
    this.windSin = new Float64Array(size);
    this.windCos = new Float64Array(size);
    const stride = cols + 1;
    for (let y = 1; y < rows; y++) {
      for (let x = 1; x < cols; x++) {
        const i = y * stride + x;
        const phase = x * 0.3 + y * 0.25;
        this.windSin[i] = Math.sin(phase);
        this.windCos[i] = Math.cos(phase);
      }
    }
  }
  impact(u: number, v: number, speed: number) {
    const stride = this.cols + 1;
    const force = Math.min(9, Math.max(0, speed) * 0.3);
    for (let y = 1; y < this.rows; y++) {
      for (let x = 1; x < this.cols; x++) {
        const distance = ((x / this.cols - u) * 7.32) ** 2 + ((y / this.rows - v) * 2.44) ** 2;
        const index = y * stride + x;
        this.velocity[index] = Math.min(
          12,
          this.velocity[index]! + force * Math.exp(-distance / 0.32),
        );
      }
    }
  }
  step(dt: number, time: number, wind: number) {
    this.accumulator += Math.max(0, Math.min(0.1, dt));
    const step = 1 / 120;
    const stride = this.cols + 1;
    const decay = Math.exp(-4.2 * step);
    const windScale = wind * 0.45;
    // High-detail cloth may sample wind at each fixed 120 Hz substep;
    // default/legacy timing remains byte-identical for recorded replays.
    // Advance by recurrence: only two trigonometric calls per render update.
    const phase = (this.fixedWindPhase ? time - this.accumulator + step : time) * 1.7;
    let sinTime = Math.sin(phase);
    let cosTime = Math.cos(phase);
    while (this.accumulator + 1e-9 >= step) {
      this.accumulator -= step;
      for (let y = 1; y < this.rows; y++) {
        for (let x = 1; x < this.cols; x++) {
          const i = y * stride + x;
          const current = this.displacement[i]!;
          const lap =
            this.displacement[i - 1]! +
            this.displacement[i + 1]! +
            this.displacement[i - stride]! +
            this.displacement[i + stride]! -
            4 * current;
          const breeze = (sinTime * this.windCos[i]! + cosTime * this.windSin[i]!) * windScale;
          const velocity = (this.velocity[i]! + (lap * 380 - current * 24 + breeze) * step) * decay;
          this.velocity[i] = velocity;
          this.next[i] = Math.max(-0.18, Math.min(0.85, current + velocity * step));
        }
      }
      this.displacement.set(this.next);
      if (this.fixedWindPhase) {
        const nextSin = sinTime * WIND_PHASE_COS_STEP + cosTime * WIND_PHASE_SIN_STEP;
        cosTime = cosTime * WIND_PHASE_COS_STEP - sinTime * WIND_PHASE_SIN_STEP;
        sinTime = nextSin;
      }
    }
  }
}

export interface NetBall {
  x: number;
  z: number;
  height: number;
  vx: number;
  vz: number;
}
/** Swept contact against the rear net, including high-speed shots that cross
 * the whole plane in one snapshot. Mirrored goals use the same local UV. */
export function rearNetImpact(previous: NetBall, ball: NetBall, side: number, fieldX: number) {
  const depth = side * ball.x - fieldX;
  const before = side * previous.x - fieldX;
  const plane = 1.72;
  if (before >= plane || depth < plane || depth - before > 5 || depth <= before) return null;
  const alpha = (plane - before) / (depth - before);
  const z = previous.z + (ball.z - previous.z) * alpha;
  const height = previous.height + (ball.height - previous.height) * alpha;
  if (Math.abs(z) > 3.66 || height < 0 || height > 2.44) return null;
  return {
    u: 0.5 - (side * z) / 7.32,
    v: 1 - height / 2.44,
    speed: Math.hypot(ball.vx, ball.vz, previous.vx, previous.vz) / Math.SQRT2,
  };
}

/** The latest post or crossbar hit the match logged at this end since `seen`. */
export function loggedFrameStrike<T extends { type: string; side: string }>(
  events: readonly T[],
  sequence: number,
  seen: number,
  end: number,
) {
  if (sequence <= seen) return undefined;
  const attackers = end > 0 ? "home" : "away";
  return events
    .slice(seen - sequence)
    .filter((event) => event.type === "post" && event.side === attackers)
    .pop();
}

/**
 * Strength (0-1) of a post or crossbar hit in a replay, which has no match log:
 * the ball loses or turns its velocity right at the frame. A ball that only
 * passes close by keeps its velocity and leaves the frame still.
 */
export function goalFrameStrike(previous: NetBall, ball: NetBall, side: number, fieldX: number) {
  const depth = side * ball.x - fieldX;
  // Recordings made before contact revision 10 rebound 1.6 m short of the line.
  if (depth < -1.9 || depth > 0.5) return 0;
  const wide = Math.abs(ball.z);
  const post = Math.abs(wide - 3.66) < 0.8 && ball.height < 2.9;
  const bar = wide < 3.9 && Math.abs(ball.height - 2.44) < 0.8;
  const before = Math.hypot(previous.vx, previous.vz);
  if ((!post && !bar) || before < 6 || Math.hypot(ball.vx, ball.vz) >= before) return 0;
  const turned = Math.hypot(ball.vx - previous.vx, ball.vz - previous.vz);
  return turned < 5 ? 0 : Math.min(1, turned / 25);
}
