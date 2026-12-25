/** World limits of the visitors' seats: the same corner as `awayCorner`. */
export const AWAY_SECTOR = { x: -52.6, z: -19.9 };

/** Seconds between two chances of an ola, and seconds one lap takes. */
const OLA_EVERY = 100;
const OLA_LAP = 17;
const OLA_PLANS = 12;
export type OlaPlan = Readonly<{ start: number; laps: number; from: number; turn: 1 | -1 }>;

/** When and where each ola starts: drawn once per fixture. */
export function olaPlans(draw: () => number): readonly OlaPlan[] {
  return Array.from({ length: OLA_PLANS }, () => ({
    start: 25 + draw() * 25,
    laps: 1.5 + draw(),
    from: draw() * Math.PI * 2,
    turn: draw() < 0.5 ? 1 : -1,
  }));
}

/** Writes the angle of the crest into x and its strength, 0 to 1, into y. */
export function setOla(target: { x: number; y: number }, plans: readonly OlaPlan[], time: number) {
  const plan = plans[Math.floor(time / OLA_EVERY) % OLA_PLANS]!;
  const age = (time % OLA_EVERY) - plan.start;
  const left = plan.laps * OLA_LAP - age;
  target.x = (plan.from + (plan.turn * age * Math.PI * 2) / OLA_LAP) % (Math.PI * 2);
  target.y = Math.max(0, Math.min(1, age / 3, left / 4));
}

/** Two articulated arm segments share the supporter's existing draw. All
 * phases come from seat coordinates, so no spectator animation loop runs on CPU. */
export const CROWD_MOTION_GLSL = `
uniform float crowdTime, crowdPulse, crowdAgitation;
// Angle and strength of the ola, share of motion allowed, 1 when visitors cheer.
uniform vec4 crowdOla;
attribute vec2 crowdLimb;
float crowdCheer, crowdCrest, crowdVisitor;
/** What this seat feels now: only the side that attacks or scores gets up. */
void crowdFeel() {
  vec3 seat = instanceMatrix[3].xyz;
  crowdVisitor = step(seat.x, ${AWAY_SECTOR.x.toFixed(1)}) * step(seat.z, ${AWAY_SECTOR.z.toFixed(1)});
  crowdCheer = crowdPulse * mix(1.0 - crowdVisitor, crowdVisitor, crowdOla.w);
  float turn = abs(mod(atan(seat.z, seat.x) - crowdOla.x + 9.42477796, 6.2831853) - 3.14159265);
  crowdCrest = crowdOla.y * exp(-turn * turn * 20.0);
}
/** Metres off the ground: standing up for the ola, or short flights in a goal,
 * each on its own beat. A sine floats; a parabola lands. */
float crowdLift() {
  float beat = fract(crowdTime * (1.7 + 0.6 * crowdStyle.x) + crowdStyle.y * 7.0 + crowdStyle.x * 13.0);
  return 0.3 * crowdCrest
    + 4.0 * beat * (1.0 - beat) * crowdCheer * crowdOla.z * (0.14 + 0.24 * crowdStyle.y);
}
vec3 crowdRotate(vec3 v, float z, float x) {
  float cz = cos(z), sz = sin(z), cx = cos(x), sx = sin(x);
  v.xy = mat2(cz, sz, -sz, cz) * v.xy;
  v.yz = mat2(cx, sx, -sx, cx) * v.yz;
  return v;
}
vec3 crowdArticulate(vec3 v, bool normalOnly) {
  if (crowdLimb.y < 0.5) return v;
  float side = crowdLimb.x;
  float phase = instanceMatrix[3].x * 0.71 + instanceMatrix[3].z * 0.37;
  float clap = step(0.34, crowdStyle.y) * (1.0 - step(0.68, crowdStyle.y)) * (1.0 - crowdCrest);
  float beat = 0.5 + 0.5 * sin(crowdTime * (4.4 + crowdStyle.x * 1.5) + phase);
  float chant = 0.5 + 0.5 * sin(crowdTime * 2.6 + instanceMatrix[3].x * 0.14);
  float energy = clamp(crowdCheer + crowdCrest + chant * 0.14, 0.0, 1.0);
  float raise = energy * (0.76 + 0.24 * sin(crowdTime * 2.2 + phase));
  float shoulderZ = side * (0.10 * sin(crowdTime * 1.2 + phase) + raise * mix(2.62, 0.22, clap));
  float shoulderX = -clap * (0.38 + energy * 0.84);
  float elbowX = -clap * (0.44 + energy * (0.58 + beat * 0.56));
  float elbowZ = -side * energy * mix(0.28, 0.28 + beat * 0.22, clap);
  // The quiet ones watch with folded arms until something happens.
  float folded = step(0.68, crowdStyle.y) * step(crowdStyle.y, 0.86) * (1.0 - smoothstep(0.15, 0.4, energy));
  shoulderX -= folded * 0.22;
  elbowX -= folded * 1.45;
  elbowZ -= side * folded * 1.1;
  vec3 shoulder = vec3(side * 0.21, 0.25, 0.0);
  vec3 elbow = vec3(side * 0.245, 0.025, 0.0);
  if (crowdLimb.y > 1.5) {
    if (!normalOnly) v -= elbow;
    v = crowdRotate(v, elbowZ, elbowX);
    if (!normalOnly) v += elbow;
  }
  if (!normalOnly) v -= shoulder;
  v = crowdRotate(v, shoulderZ, shoulderX);
  if (!normalOnly) v += shoulder;
  return v;
}
`;
