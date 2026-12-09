import type { GroundContactInput } from "./ground-contact";

/** The Y row of the real ankle-to-world FK chain, sampled at the origin and
 * three basis vectors. Only Y is needed to find the deepest boot sole point:
 * no temporary Vector3, Matrix4, Euler or per-joint closure is allocated for
 * each basis point. All trigonometry is shared across the four projections.
 *
 * Rotations follow the player rig exactly: ankle Rx, knee Rx, leg Rx*Rz,
 * hip Rx*Ry*Rz and root Rx*Rz (yaw does not change world height).
 */
export function projectSoleBasis(input: GroundContactInput, left: boolean, ankleDelta = 0) {
  const { P, pose } = input;
  const ankle = (left ? pose.ankleL : pose.ankleR) + ankleDelta;
  const knee = -(left ? pose.kneeL : pose.kneeR);
  const legPitch = left ? pose.legLPitch : pose.legRPitch;
  const legRoll = left ? pose.legLRoll : pose.legRRoll;
  const hipRoll = pose.hipRoll + (input.hipRollOffset ?? 0);
  const ac = Math.cos(ankle),
    as = Math.sin(ankle);
  const kc = Math.cos(knee),
    ks = Math.sin(knee);
  const lc = Math.cos(legPitch),
    ls = Math.sin(legPitch);
  const lrc = Math.cos(legRoll),
    lrs = Math.sin(legRoll);
  const hc = Math.cos(pose.hipPitch),
    hs = Math.sin(pose.hipPitch);
  const hyc = Math.cos(pose.hipYaw),
    hys = Math.sin(pose.hipYaw);
  const hrc = Math.cos(hipRoll),
    hrs = Math.sin(hipRoll);
  const rc = Math.cos(input.leanX),
    rs = Math.sin(input.leanX);
  const rrc = Math.cos(input.leanZ),
    rrs = Math.sin(input.leanZ);
  const legX = (left ? 1 : -1) * (P.hipW ?? 0.255) * 0.36;
  const pelvisY = P.hipY + pose.hipY;
  const hipDrop = P.hipH * 0.4;
  const shiftX = input.hipShiftX;
  const projectY = (x: number, y: number, z: number): number => {
    // At the ankle, rotate about X then lower to the knee origin.
    const ankleY = y * ac - z * as - P.shin;
    const ankleZ = y * as + z * ac;
    // Anatomical knee flexion and femur translation.
    const kneeY = ankleY * kc - ankleZ * ks - P.thigh;
    const kneeZ = ankleY * ks + ankleZ * kc;
    // Leg roll, then leg pitch.
    const thighX = x * lrc - kneeY * lrs;
    const thighY = x * lrs + kneeY * lrc;
    const legY = thighY * lc - kneeZ * ls;
    const legZ = thighY * ls + kneeZ * lc;
    // Hip roll, yaw and pitch.
    const pelvisX = thighX + legX;
    const pelvisLocalY = legY - hipDrop;
    const hipX = pelvisX * hrc - pelvisLocalY * hrs;
    const hipY = pelvisX * hrs + pelvisLocalY * hrc;
    const yawX = hipX * hyc + legZ * hys;
    const yawZ = -hipX * hys + legZ * hyc;
    const pitchedY = hipY * hc - yawZ * hs + pelvisY;
    const pitchedZ = hipY * hs + yawZ * hc;
    // Root lean: yaw does not affect Y; take only the final projected row.
    return ((yawX + shiftX) * rrs + pitchedY * rrc) * rc - pitchedZ * rs;
  };
  const origin = projectY(0, 0, 0);
  return {
    origin,
    axisX: projectY(1, 0, 0) - origin,
    axisY: projectY(0, 1, 0) - origin,
    axisZ: projectY(0, 0, 1) - origin,
  };
}
