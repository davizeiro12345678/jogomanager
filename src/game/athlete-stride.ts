import { JOINTS, type Pose } from "./animation-core";
import { solveLegTarget } from "./gait-kinematics";
import type { Proportions } from "./player-model";
import type { VisualMotion } from "./visual-motion";

/** Both bodies call these functions, so the detailed athlete and the instanced
 * one put their feet on the same blades of grass. Presentation only. */
export const LEG_JOINTS = new Set(JOINTS.filter((joint) => /leg|knee|ankle|^hipY$/.test(joint)));
const OFF_FEET = /dive|save|catch|jump|header|tackle|slide|fall|celebrat|limp|slip/i;
const unit = (n: number) => Math.max(0, Math.min(1, n));

/** How much of the legs belongs to the stride, full from a slow walk on. Mixed
 * with the clip up to a jog, a walking foot slid along with the body. Turning,
 * braking and backing off are read in the trunk while the legs keep going. */
export function strideShare(speed: number, action: string | null, clip: string): number {
  if (action ? !/^(turn|decelerate|backpedal)$/.test(action) : OFF_FEET.test(clip)) return 0;
  return unit((speed - 0.2) / 0.3);
}

export function strideLegs(pose: Pose, gait: Pose, share: number) {
  if (share > 0) for (const joint of LEG_JOINTS) pose[joint] += (gait[joint] - pose[joint]) * share;
}

/** Each foot's spot on the turf and how far the stride has drifted from it. */
const spot = () => ({ held: false, x: 0, z: 0, dx: 0, dz: 0 });
const feet = new WeakMap<VisualMotion, [ReturnType<typeof spot>, ReturnType<typeof spot>]>();
const leg = { pitch: 0, knee: 0, ankle: 0, roll: 0 };

/** The pelvis sways, turns and leans over feet that stay where the stride put
 * them, and the supporting foot stays on its own spot of turf. Without this a
 * sprinter's lean alone drove the leading heel 4 cm into the ground. */
export function plantStride(
  pose: Pose,
  P: Pick<Proportions, "hipY" | "hipH" | "hipW" | "thigh" | "shin" | "footH" | "footLen">,
  motion: VisualMotion,
  share: number,
  support: { left: number; right: number } | undefined,
  shift: number,
  roll: number,
) {
  const { leanX, leanZ, yaw, step } = motion;
  let spots = feet.get(motion);
  if (!spots) feet.set(motion, (spots = [spot(), spot()]));
  const cx = Math.cos(leanX);
  const sx = Math.sin(leanX);
  const cz = Math.cos(leanZ);
  const sz = Math.sin(leanZ);
  const cp = Math.cos(pose.hipPitch);
  const sp = Math.sin(pose.hipPitch);
  const cw = Math.cos(pose.hipYaw);
  const sw = Math.sin(pose.hipYaw);
  const cr = Math.cos(pose.hipRoll + roll);
  const sr = Math.sin(pose.hipRoll + roll);
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const height = P.hipY + pose.hipY;
  const drop = P.hipH * 0.4;
  // Where the lean carries the pelvis. The feet stay below it fore and aft.
  const pelvisX = shift * cz - height * sz;
  const pelvisUp = shift * sz + height * cz;
  const pelvisY = pelvisUp * cx;
  const pelvisZ = pelvisUp * sx;
  for (let side = 0; side < 2; side++) {
    const left = side === 0;
    const foot = spots[side]!;
    const held = support && step > 0 && share > 0.5 && motion.speed < 9 ? support : undefined;
    const planted = held !== undefined && (left ? held.left : held.right) > 0.5;
    const socket = (left ? 0.36 : -0.36) * P.hipW;
    const pitch = left ? pose.legLPitch : pose.legRPitch;
    const bend = -(left ? pose.kneeL : pose.kneeR);
    const angle = pitch + bend + (left ? pose.ankleL : pose.ankleR);
    const abduct = left ? pose.legLRoll : pose.legRRoll;
    // Ankle below its socket, as the stride alone placed it.
    const thigh = -P.thigh - P.shin * Math.cos(bend);
    const back = -P.shin * Math.sin(bend);
    const x0 = -thigh * Math.sin(abduct);
    const flat = thigh * Math.cos(abduct);
    const y0 = flat * Math.cos(pitch) - back * Math.sin(pitch);
    const z0 = flat * Math.sin(pitch) + back * Math.cos(pitch);
    let ax = socket + x0;
    let az = z0 + pelvisZ;
    // The ball of the foot is the pivot of toe-off, so that is what stays put.
    const ball = 0.29 * P.footLen * Math.cos(angle) - 0.64 * P.footH * Math.sin(angle);
    const bx = motion.x + ax * cy + (az + ball) * sy;
    const bz = motion.z - ax * sy + (az + ball) * cy;
    if (planted && !foot.held) {
      foot.x = bx + foot.dx;
      foot.z = bz + foot.dz;
    }
    // A spot too far away is let go rather than dragged back.
    foot.held = planted && Math.hypot(foot.x - bx, foot.z - bz) < 0.3;
    const fade = step > 0 ? Math.exp(-step / 0.06) : 0;
    foot.dx = foot.held ? foot.x - bx : foot.dx * fade;
    foot.dz = foot.held ? foot.z - bz : foot.dz * fade;
    ax += foot.dx * cy - foot.dz * sy - pelvisX;
    az += foot.dx * sy + foot.dz * cy - pelvisZ;
    const ay = height - drop + y0 - pelvisY;
    // Undo the lean, then the pelvis, to ask the leg for that same point.
    const y1 = ay * cx + az * sx;
    const z1 = az * cx - ay * sx;
    const x2 = ax * cz + y1 * sz;
    const y2 = y1 * cz - ax * sz;
    const y3 = y2 * cp + z1 * sp;
    const z3 = z1 * cp - y2 * sp;
    const x4 = x2 * cw - z3 * sw;
    const z4 = x2 * sw + z3 * cw;
    const x = x4 * cr + y3 * sr - socket;
    const y = y3 * cr - x4 * sr + drop;
    const fore = z0 + (z4 - z0) * share;
    const down = -(y0 + (y - y0) * share);
    const across = x0 + (x - x0) * share;
    // Close to straight, a millimetre of reach is degrees of knee: ease in.
    const over = Math.hypot(fore, down, across) / (P.thigh + P.shin) - 0.95;
    const ease = over > 0 ? (1 - 0.05 * Math.exp(-over / 0.05)) / (0.95 + over) : 1;
    solveLegTarget(fore * ease, down * ease, P.thigh, P.shin, across * ease, leg);
    const ankle = angle - leg.pitch + leg.knee - (leanX + pose.hipPitch) * share;
    if (left) {
      pose.legLPitch = leg.pitch;
      pose.kneeL = leg.knee;
      pose.legLRoll = leg.roll;
      pose.ankleL = ankle;
    } else {
      pose.legRPitch = leg.pitch;
      pose.kneeR = leg.knee;
      pose.legRRoll = leg.roll;
      pose.ankleR = ankle;
    }
  }
}
