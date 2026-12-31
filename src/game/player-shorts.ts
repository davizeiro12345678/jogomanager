import * as THREE from "three";
import type { Proportions } from "./player-model";

/** One garment: a continuous waist branches into two tailored openings.
 * The crotch is part of the topology rather than a capped pelvis plus two
 * oversized sleeves. Vertices below the seat are weighted to the legs. */
/** Depth of the rise in pelvis heights. Match shorts hang clear of the body. */
export const SHORTS_RISE = 0.96;
/** Share of the thigh covered: match shorts end a palm above the knee. */
export const SHORTS_HEM = 0.58;

export function footballShorts(
  p: Pick<Proportions, "hipW" | "hipH" | "chestD" | "thigh" | "legR">,
  radial = 16,
  options?: {
    waistOnly?: boolean;
    waistRows?: number;
    legRows?: number;
    rolledHem?: boolean;
    /** The seat of long trousers: its openings close inside the trouser legs. */
    seat?: boolean;
  },
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const openingLeg: number[] = [];
  const lining: number[] = [];
  const indices: number[] = [];
  const centers = p.hipW * 0.36;
  // The crotch closes between the legs, but its outer contour still has to
  // contain the quadriceps. A circle with radius equal to the joint spacing
  // was too narrow and let triangular patches of thigh pierce the garment.
  const crotchRadius = (centers + p.legR * 1.34 + 0.01) * 0.5;
  const top = p.hipH * 0.5;
  const crotch = -p.hipH * SHORTS_RISE;
  const hem = -p.hipH * 0.4 - p.thigh * SHORTS_HEM;
  const append = (x: number, y: number, z: number, u: number, leg = 0) => {
    positions.push(x, y, z);
    uvs.push(u, (y - hem) / (top - hem));
    openingLeg.push(leg);
  };
  const stitch = (a: number, b: number, count: number) => {
    for (let i = 0; i < count; i++)
      indices.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1);
  };
  const rows = options?.waistRows ?? 8;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const split = t * t * (3 - 2 * t);
    // Keep a full front/seat panel until the lower rise. Collapsing its centre
    // from the waistband made a deep artificial cleft on both sides. Only
    // depth changes here; branch endpoints and leg skinning stay identical.
    const depthSplit = THREE.MathUtils.smoothstep(t, 0.52, 1);
    for (let i = 0; i <= radial * 2; i++) {
      const right = i > radial;
      const phase = ((right ? i - radial : i) / radial) * Math.PI * 2;
      const sign = right ? -1 : 1;
      // Keep room over the seat with natural posterior gluteal curvature and
      // cleaner anterior hip drape instead of a flat cardboard pelvis silhouette.
      const cosHalf = sign * Math.cos(phase / 2);
      const gluteCurve = Math.max(0, -cosHalf) * Math.sin(t * Math.PI) * p.chestD * 0.14;
      const xWaist = sign * Math.sin(phase / 2) * p.hipW * (0.618 + Math.sin(t * Math.PI) * 0.01);
      const zWaist = cosHalf * p.chestD * (0.87 + Math.sin(t * Math.PI) * 0.012) - gluteCurve;
      const xLeg = sign * crotchRadius * (1 - Math.cos(phase));
      const zLeg = sign * Math.sin(phase) * (p.legR * 1.34 + 0.007) - gluteCurve * 0.4;
      append(
        xWaist + (xLeg - xWaist) * split,
        top + (crotch - top) * t,
        // Half way between one waist and two legs both outlines are out of
        // phase, and their mean pinched the garment in at the hip.
        (zWaist + (zLeg - zWaist) * depthSplit) * (1 + 0.5 * depthSplit * (1 - depthSplit)),
        i / (radial * 2),
      );
    }
    if (row) stitch((row - 1) * (radial * 2 + 1), row * (radial * 2 + 1), radial * 2);
  }
  const branch = rows * (radial * 2 + 1);
  const angleStep = (Math.PI * 2) / radial;
  // A whole radial step only changes where the seam starts. Rotate by the
  // nearest equivalent angle so stitching the rise does not pinch the cloth
  // through the quadriceps, especially when the low LOD has just two rings.
  const openingTurn = (radial / 4 - Math.round(radial / 4)) * angleStep;
  for (const sign of options?.waistOnly ? [] : [1, -1]) {
    let previous = branch + (sign === 1 ? 0 : radial);
    const legRows = options?.legRows ?? 7;
    for (let row = 1; row <= legRows; row++) {
      const t = row / legRows;
      const y = crotch + (hem - crotch) * t;
      const center = crotchRadius + (centers - crotchRadius) * t;
      const inset = options?.seat ? 1 - 0.3 * t : 1;
      const width = (crotchRadius * (1 - t) + (p.legR * 1.26 + 0.007) * t) * inset;
      const depth = (p.legR * (1.34 + t * 0.15) + 0.007) * inset;
      const turn = THREE.MathUtils.smoothstep(t, 0, 0.55) * openingTurn;
      const fold = options?.seat ? 0 : Math.sin(Math.PI * t);
      const hemRoll = Math.exp(-(((t - 0.97) / 0.07) ** 2)) * 0.0022;
      const start = positions.length / 3;
      for (let i = 0; i <= radial; i++) {
        const phase = i * angleStep + turn;
        const panel = Math.cos(phase * 2) * fold * 0.001;
        const seam = Math.exp(-(((Math.cos(phase) + 1) / 0.18) ** 2)) * fold * 0.002;
        const tension = Math.cos(phase * 7 + sign * t * 2.5 + 0.45 * Math.sin(phase * 2));
        const drape = (Math.sin(phase * 3 - t * 3) * 0.0024 + (1 + tension) * 0.0014) * fold;
        // Match shorts are cut wide and swing off the outside of the thigh. As
        // close to the leg all round they looked like cycling shorts.
        const flare = options?.seat ? 0 : p.legR * 0.19 * t * Math.max(0, -Math.cos(phase)) ** 1.5;
        const crease =
          Math.sin(phase * 5 + t * 4) * fold * 0.0025 + hemRoll + panel + seam + drape + flare;
        append(
          sign * (center - Math.cos(phase) * (width + crease)),
          y,
          sign * Math.sin(phase) * (depth + crease),
          (sign === 1 ? 0 : 0.5) + i / (radial * 2),
          sign,
        );
      }
      stitch(previous, start, radial);
      previous = start;
    }
    if (options?.rolledHem) {
      // Fold the actual rim inward. The return shares the panel's indexed
      // edge and shows the inside of the cloth when a lifted leg exposes it.
      const rim = previous;
      const center = sign * centers;
      lining.push(positions.length / 3);
      const thickness = Math.max(p.legR * 0.026, 0.0016);
      for (const [inset, lift, reach] of [
        [thickness * 0.7, thickness * 0.2, Infinity],
        // The cloth is narrower up there than at its own flared hem, and behind
        // the thigh it ends close to the skin: through a wider gap a lifted leg
        // showed the pitch behind the player.
        [p.legR * 0.16, p.thigh * 0.18, (p.legR * 1.31) / Math.cos(angleStep / 2)],
      ] as const) {
        const start = positions.length / 3;
        for (let i = 0; i <= radial; i++) {
          const vertex = rim + i;
          const across = positions[vertex * 3]! - center;
          const forward = positions[vertex * 3 + 2]!;
          const scale = Math.min(
            1 - inset / (p.legR * 1.37 + 0.007),
            forward < 0 ? reach / Math.hypot(across, forward) : 1,
          );
          append(center + across * scale, hem + lift, forward * scale, uvs[vertex * 2]!, sign);
        }
        stitch(previous, start, radial);
        previous = start;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  // Both openings cross the centre plane. Preserve their authored identity
  // until skinning, instead of assigning a femur from the vertex's x sign.
  geometry.setAttribute("openingLeg", new THREE.Float32BufferAttribute(openingLeg, 1));
  geometry.setIndex(indices);
  const color = new Float32Array(positions.length);
  const attributes = geometry.getAttribute("uv");
  for (let i = 0; i < attributes.count; i++) {
    const v = attributes.getY(i);
    const waistband = Math.exp(-(((v - 0.96) / 0.028) ** 2)) * 0.1;
    const hemShade = options?.seat ? 0 : Math.exp(-(((v - 0.015) / 0.036) ** 2)) * 0.225;
    const lateral = Math.abs(positions[i * 3]!) / (p.hipW * 0.36 + p.legR * 1.16 + 0.007);
    const panel =
      THREE.MathUtils.smoothstep(lateral, 0.89, 0.995) * 0.17 +
      0.068 * Math.exp(-(((v - 0.81) / 0.092) ** 2));
    // White cloth without occlusion read as one inflated ball. The inside of
    // each leg, the fold under the seat and the drape lines give it a body.
    const y = positions[i * 3 + 1]!;
    const below = 1 - THREE.MathUtils.smoothstep(y, crotch, crotch + p.hipH * 0.7);
    const inside = (1 - THREE.MathUtils.smoothstep(lateral, 0.1, 0.52)) * below * 0.3;
    const behind = positions[i * 3 + 2]! < 0 ? 1 : 0.55;
    const fold = Math.exp(-(((y - crotch - p.hipH * 0.16) / (p.hipH * 0.13)) ** 2)) * 0.12 * behind;
    const angle = Math.atan2(positions[i * 3 + 2]!, Math.abs(positions[i * 3]!) - centers);
    const drape = (0.5 + 0.5 * Math.sin(angle * 6 + v * 5)) * 0.075 * (1 - v);
    // The legs of long trousers carry on from the seat, so its shade has to end
    // before they do: two tones drew a ragged W across the thighs.
    const worn = options?.seat ? THREE.MathUtils.smoothstep(y, crotch * 1.6, crotch * 0.4) : 1;
    const cloth = Math.max(0.4, 1 - (waistband + hemShade + panel + inside + fold + drape) * worn);
    color.set([cloth, cloth, Math.min(1, cloth * 1.015)], i * 3);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  // Smooth duplicated UV seams, including the split at the crotch.
  const normal = geometry.getAttribute("normal");
  const seams = new Map<string, number[]>();
  for (let i = 0; i < positions.length / 3; i++) {
    const key = positions
      .slice(i * 3, i * 3 + 3)
      .map((v) => Math.round(v * 1e6))
      .join(",");
    const list = seams.get(key);
    if (list) list.push(i);
    else seams.set(key, [i]);
  }
  const n = new THREE.Vector3();
  for (const list of seams.values()) {
    if (list.length < 2) continue;
    n.set(0, 0, 0);
    for (const i of list) n.add(new THREE.Vector3(normal.getX(i), normal.getY(i), normal.getZ(i)));
    n.normalize();
    for (const i of list) normal.setXYZ(i, n.x, n.y, n.z);
  }
  // The seat narrows to end inside the trouser legs; lit as it leans, it was
  // darker than they are and the crossing showed.
  if (options?.seat)
    openingLeg.forEach((leg, i) => {
      if (leg) normal.setXYZ(i, ...n.set(normal.getX(i), 0, normal.getZ(i)).normalize().toArray());
    });
  // Light reaches the inside through the opening of the leg and a little through
  // the weave. Lit from the thigh it covers, or from the other one, it was a
  // black hole.
  for (const first of lining)
    for (let i = first; i < first + 2 * (radial + 1); i++) {
      geometry.getAttribute("color").setXYZ(i, 0.85, 0.85, 0.85);
      n.set(-normal.getX(i) * 0.35, -1, -normal.getZ(i) * 0.35).normalize();
      normal.setXYZ(i, n.x, n.y, n.z);
    }
  return geometry;
}
