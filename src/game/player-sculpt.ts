import { finishBuild } from "./build-steps";
import * as THREE from "three";
import type { PlayerLook, Proportions } from "./player-model";
import { makeLookRng } from "./player-model";
import { FACE, faceMorphology, irisTone, skinAlbedo } from "./player-morphology";
import type { PlayerMaterials } from "./player-materials";
import {
  addLock,
  awayFromSkull,
  growHair,
  KNOT,
  newGrowth,
  shellLift,
  strip,
  tied,
  TUFT_U,
  type Groom,
  type Growth,
} from "./hair-strands";
import { rigPart, type RigPart } from "./rig-geometry";
import {
  beardMaterial,
  beardAlbedo,
  bodyHairTone,
  eyeWhiteMaterial,
  goldMaterial,
  headbandMaterial,
  irisMaterial,
  pupilMaterial,
  skinDetailMaterial,
} from "./rig-materials";

const { smoothstep: smooth, lerp: mix, clamp } = THREE.MathUtils;

// Chin, jaw angle, cheekbones, temples and crown: half breadth, half depth and
// centre of each level, from the average adult skull (155 mm across the
// parietals, 138 mm at the cheekbones, 112 mm at the angles of the jaw).
const HEAD_PROFILE = [
  [-1.14, 0.012, 0.012, 0.33],
  [-1.09, 0.27, 0.275, 0.31],
  [-1, 0.426, 0.455, 0.235],
  [-0.86, 0.562, 0.58, 0.155],
  [-0.68, 0.658, 0.682, 0.097],
  [-0.48, 0.71, 0.752, 0.036],
  [-0.25, 0.772, 0.822, -0.012],
  [-0.05, 0.816, 0.88, -0.036],
  [0.2, 0.84, 0.9, -0.042],
  [0.45, 0.852, 0.88, -0.044],
  [0.7, 0.79, 0.796, -0.05],
  [0.9, 0.647, 0.655, -0.06],
  [1.04, 0.44, 0.452, -0.068],
  // A dome is round to its pole. Straight down from here the crown was a cone.
  [1.11, 0.247, 0.254, -0.07],
  [1.133, 0.118, 0.122, -0.07],
  [1.14, 0.006, 0.006, -0.07],
] as const;

function profile(y: number) {
  const row = Math.max(0, HEAD_PROFILE.findIndex((r) => r[0] >= y) - 1);
  const a = HEAD_PROFILE[row]!;
  const b = HEAD_PROFILE[Math.min(row + 1, HEAD_PROFILE.length - 1)]!;
  const t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  // Catmull-Rom tangents give smooth cheeks without a ledge at every ring.
  const previous = HEAD_PROFILE[Math.max(0, row - 1)]!;
  const next = HEAD_PROFILE[Math.min(HEAD_PROFILE.length - 1, row + 2)]!;
  const sample = (column: 1 | 2 | 3) => {
    const span = b[0] - a[0];
    const m0 = (b[column] - previous[column]) / (b[0] - previous[0]);
    const m1 = (next[column] - a[column]) / (next[0] - a[0]);
    return (
      (2 * t * t * t - 3 * t * t + 1) * a[column] +
      (t * t * t - 2 * t * t + t) * span * m0 +
      (-2 * t * t * t + 3 * t * t) * b[column] +
      (t * t * t - t * t) * span * m1
    );
  };
  return {
    width: Math.max(0.006, sample(1)),
    depth: Math.max(0.006, sample(2)),
    center: sample(3),
  };
}

/** Half breadth of the skull where the ear grows out of it. */
const EAR_ROOT = 0.836;

/** Most landmarks are nowhere near a given point of the head: skip the exponent. */
const gauss = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) => {
  const away = ((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2;
  return away > 14 ? 0 : Math.exp(-away);
};

// Concentrate vertices around eyes, nose and mouth; the back of the skull
// needs fewer samples. This adds detail without multiplying every head ring.
const headAngle = (u: number) => u * Math.PI * 2 - Math.sin(u * Math.PI * 2) * 0.6;

/** The mouth and the wings of the nose bend within millimetres: their rows come
 * from the crown. The skin map keeps its own grid, so no pore moves. */
const faceRow = (row: number) => {
  // Even steps in height left the last ring far from the pole: a cone on a dome.
  const q = (1 - row) / 0.2;
  const v = q < 1 ? 1 - 0.2 * q * (0.12 + q * (1.76 - 0.88 * q)) : row;
  return v - (Math.sin((v - 0.29) * Math.PI * 2) + 0.9686) * 0.0446;
};

/** The hair shell and a few portrait-only roots need the same irregular,
 * receded hairline.  Sharing this curve prevents a strand from floating under
 * the fitted scalp when a player changes style in the studio. */
function fittedHairlineY(angle: number, face: ReturnType<typeof faceMorphology>, detail: boolean) {
  const front = Math.max(0, Math.cos(angle));
  const across = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
  // Every man has his own: level or receding, with or without a peak.
  const own = 0.5 + 0.5 * Math.sin(face.parting * 41 + face.hairline * 300);
  const edgeNoise = detail
    ? 0.012 * Math.sin(angle * 9 + face.parting * 9) +
      0.009 * Math.sin(angle * 21 - face.parting * 4.1)
    : 0;
  // A hairline crosses the forehead nearly level, recedes a little at the
  // corners, drops down the temple to a sideburn before the ear, passes over
  // the ear and falls behind it to the nape.
  const { smoothstep } = THREE.MathUtils;
  const forehead =
    0.7 +
    face.hairline +
    (0.02 + 0.07 * own) * smoothstep(across, 0.2, 0.66) -
    0.035 * (1 - own) * Math.exp(-((across / 0.16) ** 2));
  const sideburn = -0.12 + 0.27 * smoothstep(across, 1.4, 1.56);
  const nape = 0.15 - 0.64 * smoothstep(across, 1.72, 2.2) + 0.03 * smoothstep(across, 2.5, 3.1);
  return (
    THREE.MathUtils.lerp(
      forehead,
      THREE.MathUtils.lerp(sideburn, nape, smoothstep(across, 1.56, 1.74)),
      smoothstep(across, 0.52, 1.26),
    ) +
    edgeNoise * front ** 3
  );
}

/**
 * How far a point of the scalp lies inside the hair, in head radii: negative on
 * bare skin. The line runs down the temple, so its height above the point says
 * nothing there, and a fade measured that way ended in the rim of a cap.
 */
function hairlineDepth(face: ReturnType<typeof faceMorphology>, detail: boolean) {
  const steps = 120,
    turn = (Math.PI * 2) / steps,
    reach = 4;
  const line = Float64Array.from({ length: steps }, (_, i) =>
    fittedHairlineY(i * turn, face, detail),
  );
  return (y: number, angle: number) => {
    if (y < -0.6) return -1;
    const column = Math.round(angle / turn) + steps * 4;
    const above = y - line[column % steps]!;
    let depth = Math.abs(above);
    for (let k = 1; k <= reach; k++)
      for (const side of [-k, k]) {
        const gap = y - line[(column + side) % steps]!;
        const across = k * turn * 0.86;
        depth = Math.min(depth, gap * above <= 0 ? across : Math.hypot(across, gap));
      }
    return above < 0 ? -depth : depth;
  };
}

/** The same surface sampler positions facial details and the fitted hair. */
type HeadShape = Pick<Proportions, "headR" | "headW" | "headD">;

/**
 * The stored facial landmarks describe the athlete and must remain stable for
 * existing saves.  The portrait renderer applies this small presentation
 * transform only when it builds the visible orbital surfaces: it keeps the
 * individual spacing while giving a relaxed adult eye aperture instead of
 * exposing a large, toy-like sclera in a studio close-up.
 */
function renderedEyeMetrics(face: ReturnType<typeof faceMorphology>) {
  return {
    width: face.eyeWidth * 1.06,
    opening: 0.05 + face.eyeOpening * 0.5,
  };
}

/** Free edge of a lid, in head radii from the pupil. The upper arch peaks
 * towards the nose and the lower one towards the temple: two equal arcs drew
 * the round stare of a doll. `outer` runs from the inner corner to the outer. */
function lidEdge(f: ReturnType<typeof faceMorphology>, outer: number, upper: boolean) {
  const bend = outer + (upper ? 0.2 : -0.16) * (1 - outer * outer);
  const arch = Math.max(0, 1 - bend * bend) ** (upper ? 0.62 : 0.8);
  return {
    arch,
    y: outer * f.eyeTilt + arch * renderedEyeMetrics(f).opening * (upper ? 0.35 : -0.53),
  };
}

function faceRing(y: number, seed: number) {
  const ring = profile(y);
  const face = faceMorphology(seed);
  ring.width *=
    1 +
    (face.jaw - 1) * Math.exp(-(((y + 0.7) / 0.28) ** 2)) +
    (face.chinWidth - 1) * Math.exp(-(((y + 1) / 0.145) ** 2)) +
    (face.cheek - 1) * Math.exp(-(((y + 0.15) / 0.34) ** 2)) +
    (face.cheekbone - 0.8) * 0.026 * Math.exp(-(((y + 0.12) / 0.18) ** 2)) +
    (face.temple - 1) * Math.exp(-(((y - 0.5) / 0.25) ** 2));
  ring.depth *= 1 + (face.cranialDepth - 1) * Math.exp(-(((y - 0.16) / 0.85) ** 2));
  return ring;
}

/** Everything the face adds to the bare skull, in head depths: bone first
 * (orbit, brow, cheekbone, chin), then the nose and the flesh of the mouth. */
function faceRelief(x: number, y: number, f: ReturnType<typeof faceMorphology>) {
  const side = Math.abs(x);
  const eye = side - f.eyeSpacing;
  let relief =
    -0.078 * gauss(eye, y, 0, FACE.eye + 0.005, 0.2, 0.125) -
    // The inner corner of the orbit falls in beside the bridge of the nose.
    0.034 * gauss(side, y, 0.2, 0.05, 0.075, 0.1) +
    f.browRidge *
      (0.042 * gauss(eye, y, 0.04, FACE.brow, 0.24, 0.08) +
        0.01 * gauss(x, y, 0, FACE.brow, 0.2, 0.1)) +
    0.016 * gauss(side, y, 0.58, 0.08, 0.08, 0.12) +
    // The cheek rises to meet the lower lid: a step there is a bag under the eye.
    0.024 * gauss(eye, y, 0, -0.085, 0.17, 0.055) +
    // Cheekbone, the flesh beside the nose, and the hollow under the arch.
    f.cheekbone *
      (0.062 * gauss(side, y, 0.5, -0.17, 0.17, 0.1) * (1 + Math.sign(x) * f.cheekAsymmetry) +
        0.03 * gauss(side, y, 0.63, -0.1, 0.12, 0.085) -
        0.046 * gauss(side, y, 0.5, -0.47, 0.12, 0.13)) +
    0.028 * gauss(side, y, 0.3, -0.25, 0.12, 0.13) -
    0.028 * gauss(side, y, 0.72, 0.22, 0.13, 0.2) +
    0.05 * gauss(side, y, 0.57, -0.72, 0.12, 0.13);
  if (y < 0.24 && y > -0.56) {
    const across = Math.abs(x - f.noseDeviation);
    const tip = f.noseTip;
    const along = clamp((0.2 - y) / (0.2 - tip), 0, 1);
    const wing = f.noseWidth * 1.08;
    // A straight dorsum that rounds over the tip and turns under it. The base
    // rises from the tip to the wings: level, it was one black bar from the front.
    const base = y - 0.075 * Math.min(1, across / wing) ** 2;
    const ridge =
      (along * 0.62 + smooth(along, 0, 1) * 0.38) * smooth(base, tip - 0.185, tip + 0.05);
    const half = mix(0.046 + f.noseWidth * 0.18, 0.03 + f.noseWidth * 0.55, along);
    relief +=
      (f.noseProjection * ridge + f.noseHump * gauss(0, y, 0, -0.06, 1, 0.085)) *
        (0.6 * Math.exp(-((across / half) ** 2)) + 0.4 * Math.exp(-((across / half / 1.7) ** 2))) +
      f.noseProjection *
        (0.24 * gauss(across, y, 0, tip - 0.03, f.noseWidth * 0.62, 0.07) +
          0.24 * gauss(across, y, wing, tip - 0.03, 0.03 + f.noseWidth * 0.16, 0.062) -
          0.08 * gauss(across, y, f.noseWidth * 0.62, tip - 0.1, f.noseWidth * 0.3, 0.022)) -
      0.03 * gauss(across, y, wing + 0.085, tip - 0.03, 0.04, 0.075);
  }
  if (y < -0.34) {
    // The fold runs from the wing of the nose to outside the corner of the mouth.
    const fold = side - 0.25 - clamp((-0.4 - y) / 0.28, 0, 1) * 0.13;
    const corner = f.mouthWidth * 1.17;
    const full = 0.7 + f.lipVolume * 10;
    relief +=
      0.03 * gauss(x, y, 0, FACE.mouth + 0.02, 0.3, 0.15) -
      0.014 * gauss(fold, y, 0, -0.5, 0.05, 0.1) +
      0.01 * gauss(side, y, 0.062, -0.53, 0.028, 0.05) -
      0.014 * gauss(x, y, 0, -0.53, 0.032, 0.05) +
      // Two rolls of flesh meet in the seam; the lip patches ride on them.
      full * 0.028 * gauss(x, y, 0, FACE.mouth + 0.042, f.mouthWidth * 0.76, 0.04) +
      full * 0.032 * gauss(x, y, 0, FACE.mouth - 0.056, f.mouthWidth * 0.66, 0.046) -
      0.022 * gauss(x, y, 0, FACE.mouth, f.mouthWidth * 0.8, 0.015) -
      0.026 * gauss(side, y, corner, FACE.mouth, 0.05, 0.05) -
      0.032 * gauss(x, y, 0, -0.81, 0.22, 0.045) +
      0.074 * f.chinProjection * gauss(x, y, 0, -0.95, 0.21 * f.chinWidth, 0.09) -
      f.chinCleft * gauss(x, y, 0, -0.96, 0.028, 0.07);
  }
  return relief;
}

export function headPoint(
  P: HeadShape,
  y: number,
  angle: number,
  seed = 0,
  target = new THREE.Vector3(),
) {
  const ring = faceRing(clamp(y, -1.14, 1.14), seed);
  return headPointOnRing(P, y, angle, ring, faceMorphology(seed), target);
}

function headPointOnRing(
  P: HeadShape,
  y: number,
  angle: number,
  ring: ReturnType<typeof faceRing>,
  f: ReturnType<typeof faceMorphology>,
  target: THREE.Vector3,
) {
  // Carry the temporal plane up to the ear root. A narrow head can
  // otherwise leave daylight behind a correctly sized helix. Keep this
  // correction off the cheeks, the face-space eye samples and the crown.
  // Under the ear it eases down to the angle of the jaw: ending there at once
  // left a ledge that every light from above drew as a dark slash.
  const lateral = Math.sin(angle);
  const temporal =
    smooth(Math.abs(lateral), 0.78, 0.99) *
    (1 - smooth(Math.abs(y + 0.09), 0.16, y < -0.09 ? 0.7 : 0.4));
  const x = lateral * (ring.width + Math.max(0, EAR_ROOT - ring.width) * temporal);
  const front = Math.max(0, Math.cos(angle));
  // The border of the mandible climbs from the chin to its angle below the ear.
  // What lies under that border is throat: it turns in towards the neck, and
  // that turn is the jaw line every side view was missing.
  const side = Math.abs(lateral);
  const border = -1.06 + 0.4 * smooth(side, 0.6, 0.985);
  const throat = 0.17 * smooth(side, 0.5, 0.92) * smooth(border - y, -0.05, 0.3);
  // Back-of-skull vertices have no frontal relief. Avoid evaluating the
  // orbital/nasal gaussians that are multiplied by zero on this hemisphere.
  if (front === 0) {
    // Below the occiput the nape belongs to the neck: the skull turns inside
    // it instead of ending in the rim of a bowl.
    const nape = 0.34 * smooth(-y, 0.4, 1) * smooth(-Math.cos(angle), 0, 0.6);
    return target.set(
      x * (1 - Math.max(throat, nape)) * P.headW,
      y * P.headR,
      (ring.center + Math.cos(angle) * ring.depth * (1 - nape * 0.35)) * P.headD,
    );
  }
  // A face is flatter than an ellipse between the outer corners of the eyes and
  // turns to the temples over the cheekbone.
  const across = front ** mix(0.74, 0.92, smooth(y, 0.35, 0.95));
  return target.set(
    x * (1 - throat) * P.headW,
    y * P.headR,
    (ring.center + across * ring.depth * (1 - throat * 0.5) + front ** 3 * faceRelief(x, y, f)) *
      P.headD,
  );
}

export function faceSurfaceZ(P: HeadShape, x: number, y: number, seed = 0) {
  const ring = faceRing(y / P.headR, seed);
  const angle = Math.asin(clamp(x / (P.headW * ring.width), -0.999, 0.999));
  return headPoint(P, y / P.headR, angle, seed).z;
}

function gridSurface(
  columns: number,
  rows: number,
  point: (u: number, v: number) => THREE.Vector3,
  /** Rows that run down the face turn their front the other way. */
  down = false,
) {
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let row = 0; row <= rows; row++)
    for (let col = 0; col <= columns; col++) {
      const u = col / columns,
        v = row / rows,
        p = point(u, v);
      positions.push(p.x, p.y, p.z);
      uv.push(u, v);
    }
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col,
        b = a + columns + 1;
      if (down) indices.push(b, a + 1, a, b, b + 1, a + 1);
      else indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Hair lying on the face, `lift` head radii off it. It takes the light of the
 * skin underneath: with normals of its own, the edge that blends into the
 * complexion caught the lamps alone and outlined every brow and moustache. */
function hairPatch(
  P: HeadShape,
  seed: number,
  columns: number,
  rows: number,
  at: (u: number, v: number) => [x: number, y: number, lift: number],
) {
  const lifts: number[] = [];
  const geometry = gridSurface(columns, rows, (u, v) => {
    const [x, y, lift] = at(u, v);
    lifts.push(lift * P.headR);
    return new THREE.Vector3(x, y, faceSurfaceZ(P, x, y, seed));
  });
  const position = geometry.getAttribute("position");
  lifts.forEach((lift, i) => position.setZ(i, position.getZ(i) + lift));
  return geometry;
}

type HeadSampler = (height: number, angle: number, target: THREE.Vector3) => THREE.Vector3;
const normalScratch = Array.from({ length: 4 }, () => new THREE.Vector3());
/** The same continuous tangent plane joins the skull, lids and lip edges. */
function sampleHeadNormal(
  sample: HeadSampler,
  height: number,
  angle: number,
  target: THREE.Vector3,
) {
  const [a, b, tangentAngle, tangentHeight] = normalScratch as [
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
    THREE.Vector3,
  ];
  const epsilon = 0.0005;
  tangentAngle.copy(sample(height, angle + epsilon, a)).sub(sample(height, angle - epsilon, b));
  tangentHeight.copy(sample(height + epsilon, angle, a)).sub(sample(height - epsilon, angle, b));
  return target.crossVectors(tangentAngle, tangentHeight).normalize();
}

/** One where the closed lips hide the skull, zero from their border on. */
const behindLips = (x: number, y: number, z: number, headR: number, width: number) =>
  z > 0
    ? 1 -
      smooth(
        (x / (headR * width * 0.92)) ** 2 + ((y / headR - FACE.mouth + 0.014) / 0.088) ** 2,
        0.35,
        1,
      )
    : 0;

export function sculptedHead(
  P: HeadShape,
  seed = 0,
  detail = true,
  portrait = true,
  sampling?: { columns: number; rows: number },
) {
  // Around twice the original triangles, with rows concentrated over the
  // same seeded face shape so the brow, cheeks, nose and jaw gain real contour
  // instead of uniform, unused density at the back of the skull.
  const columns = sampling?.columns ?? (detail ? (portrait ? 136 : 80) : 18);
  // Rows reuse the same anatomical ring, including the two finite-difference
  // normal samples. Keep this cache local to one build: no athlete, shape or
  // mutable geometry can escape into another player's portrait.
  const rings = new Map<number, ReturnType<typeof faceRing>>();
  const face = faceMorphology(seed);
  const sample = (height: number, angle: number, target = new THREE.Vector3()) => {
    const clamped = clamp(height, -1.14, 1.14);
    let ring = rings.get(clamped);
    if (!ring) {
      ring = faceRing(clamped, seed);
      rings.set(clamped, ring);
    }
    return headPointOnRing(P, height, angle, ring, face, target);
  };
  const geometry = gridSurface(
    columns,
    sampling?.rows ?? (detail ? (portrait ? 97 : 67) : 20),
    (u, row) => {
      const v = detail ? faceRow(row) : row;
      // Keep more rows across the eye line, nose and cheeks, where the sculpt
      // actually bends the surface; spend fewer at the smooth crown and nape.
      const centered = v * 2 - 1;
      const faceWeighted = centered * (0.7 + centered * centered * 0.3);
      return sample(faceWeighted * 1.14, headAngle(u));
    },
  );
  // Sample the normal from the continuous sculpt instead of averaging the
  // surrounding triangle planes. The concentrated orbital grid has unequal
  // triangle areas; area-weighted normals made cheek and bridge lighting
  // depend on topology, especially when switching portrait/detail density.
  // This preserves every position/index and smooths the existing surface.
  const normal = geometry.getAttribute("normal");
  const positions = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  if (detail) for (let i = 0; i < uv.count; i++) uv.setY(i, faceRow(uv.getY(i)));
  const surfaceNormal = new THREE.Vector3();
  const complexion = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const angle = headAngle(uv.getX(i)),
      height = positions.getY(i) / P.headR;
    sampleHeadNormal(sample, height, angle, surfaceNormal);
    normal.setXYZ(i, surfaceNormal.x, surfaceNormal.y, surfaceNormal.z);
    const x = positions.getX(i) / P.headW;
    const y = positions.getY(i) / P.headR;
    const front = clamp(positions.getZ(i) / P.headD, 0, 1);
    // Blood flow in cheeks, nose and lower lids, cooler sockets and creases.
    // Baked linear multipliers preserve every skin tone and add no draw calls.
    const side = Math.abs(x);
    const noseX = Math.abs(x - face.noseDeviation);
    const warmth =
      (0.05 * gauss(side, y, 0.5, -0.24, 0.22, 0.2) +
        0.045 * gauss(noseX, y, 0, face.noseTip, 0.18, 0.13) +
        0.03 * gauss(side, y, face.eyeSpacing, -0.055, 0.19, 0.08)) *
      front;
    // Local albedo, not a fake lighting lobe: it stays coherent as lights move.
    const pigmentLift = 0.041 * front * gauss(side, y, 0.53, -0.13, 0.19, 0.104);
    const shade =
      front *
      (0.108 * gauss(noseX, y, face.noseWidth * 0.62, face.noseTip - 0.098, 0.036, 0.04) +
        0.09 * gauss(noseX, y, face.noseWidth * 1.14 + 0.08, face.noseTip - 0.05, 0.04, 0.07) +
        0.09 * gauss(side, y, 0.33, 0.06, 0.2, 0.1) +
        0.11 * gauss(side, y, face.mouthWidth * 1.17, FACE.mouth, 0.045, 0.035) +
        0.036 * gauss(x, y, 0, -0.52, 0.04, 0.07) +
        0.05 * gauss(x, y, 0, -0.795, 0.2, 0.045) +
        0.05 * gauss(side, y, 0.52, -0.48, 0.12, 0.13) +
        0.048 * gauss(x, y, 0, -1.04, 0.58, 0.12));
    // Keep complexion strictly inside [0.802, 1.0] to preserve skin-tone identity
    // and portrait complexion invariants across every seeded head.
    complexion.set(
      [
        clamp(1 - shade + pigmentLift, 0.8, 1),
        clamp(1 - shade - warmth + pigmentLift * 0.9, 0.8, 1),
        clamp(1 - shade - warmth * 1.3 + pigmentLift * 0.84, 0.8, 1),
      ],
      i * 3,
    );
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(complexion, 3));
  // The lips are surfaces of their own. Behind them the skull steps back, or it
  // cut through the lower one as soon as the jaw opened.
  if (detail)
    for (let i = 0; i < positions.count; i++) {
      const [px, py, pz] = [positions.getX(i), positions.getY(i), positions.getZ(i)];
      positions.setZ(i, pz - P.headR * 0.03 * behindLips(px, py, pz, P.headR, face.mouthWidth));
    }
  for (let a = 0; a < normal.count; a += columns + 1) {
    const b = a + columns;
    const n = new THREE.Vector3(
      normal.getX(a) + normal.getX(b),
      normal.getY(a) + normal.getY(b),
      normal.getZ(a) + normal.getZ(b),
    ).normalize();
    normal.setXYZ(a, n.x, n.y, n.z);
    normal.setXYZ(b, n.x, n.y, n.z);
  }
  return geometry;
}

type HairSampling = { columns: number; rows: number; triangles?: number; sections?: number };
/** Shell and strands together, for the close portrait and for the match. */
const HAIR_DETAIL: Record<"portrait" | "match", Required<HairSampling>> = {
  portrait: { columns: 56, rows: 30, triangles: 10300, sections: 5 },
  match: { columns: 40, rows: 16, triangles: 3300, sections: 3 },
};

function groomOf(look: PlayerLook, detail: boolean, triangles: number, sections: number): Groom {
  const face = faceMorphology(look.seed);
  return {
    // A band holds the hair back from the face.
    style: look.headband && look.hairStyle === "medium" ? "headband" : look.hairStyle,
    seed: look.seed,
    parting: face.parting,
    volume: look.hairVolume,
    depthAt: hairlineDepth(face, detail),
    triangles,
    sections,
  };
}

function surfaceOf(growth: Growth) {
  const geometry = new THREE.BufferGeometry();
  for (const name of ["position", "normal", "uv", "color"] as const)
    geometry.setAttribute(
      name,
      new THREE.Float32BufferAttribute(growth[name], name === "uv" ? 2 : 3),
    );
  geometry.setIndex(growth.index);
  return geometry;
}
/** Strands on this head. `loose` is what swings free: a tail, plaits or dreads. */
function strandsOf(P: HeadShape, groom: Groom, loose = true, growth = newGrowth()) {
  growHair(growth, groom, loose);
  return surfaceOf(growth).scale(P.headW, P.headR, P.headD);
}

/** A thin shell on the scalp, in the colour of the roots, and the combed locks
 * that stand on it: one surface. Without detail the shell fills the outline. */
export function sculptedHair(
  P: HeadShape,
  look: PlayerLook,
  detail = true,
  sampling?: HairSampling,
) {
  const { columns, rows, triangles, sections } = {
    ...(detail ? HAIR_DETAIL.portrait : { columns: 18, rows: 10, triangles: 0, sections: 0 }),
    ...sampling,
  };
  const f = faceMorphology(look.seed);
  const groom = groomOf(look, detail, triangles, sections);
  const { style } = groom;
  // Coarser shells cut chords through the skull: without extra clearance the
  // parting and the nape sank under the skin and left bald patches.
  const clearance = detail ? 0.012 : 0.018;
  const hair = new THREE.Color(look.hairColor).toArray();
  const bare = follicleTone(look, 0).toArray();
  const cut = follicleTone(look, 1).toArray();
  const growth = newGrowth();
  const { smoothstep, lerp } = THREE.MathUtils;
  // Between cornrows there is only scalp.
  const [across, down] = detail && style === "braids" ? [3, 2] : [columns, rows];
  const shell = gridSurface(across, down, (u, v) => {
    const angle = headAngle(u);
    const hairline = fittedHairlineY(angle, f, detail);
    const y = hairline + (1.14 - hairline) * v;
    const p = headPoint(P, y, angle, look.seed);
    p.set(p.x / P.headW, y, p.z / P.headD);
    const depth = v === 0 ? 0 : groom.depthAt(y, angle);
    const lift = shellLift(style, p, depth, look.hairVolume, !detail);
    // The rim takes the tone of the scalp it lies on, and the sides grow out of
    // it like a barber's fade. On top it is the shade between the roots.
    const flank = 1 - smoothstep(Math.cos(angle), 0.2, 0.75);
    const full =
      (style === "braids" ? 0 : strip(style, p.x)) *
      smoothstep(
        depth,
        -0.01,
        style === "afro"
          ? 0
          : (tied(style) ? 0.2 : 0.1) + flank * (style === "short" ? 0.34 : 0.14),
      );
    const cover = scalpCover(depth) * (MACHINE_CUT[style] ?? SCALP_FADE);
    growth.color.push(
      ...hair.map(
        (tone, c) =>
          (tied(style) ? 0.85 : 0.54) * full +
          ((1 - full) * lerp(bare[c]!, cut[c]!, cover)) / Math.max(0.002, tone),
      ),
    );
    // The rim and the shaven sides sink into the scalp, which is painted with the
    // same cut hairs: a shell that ended on the skin drew its own edge.
    return awayFromSkull(
      p,
      1 +
        lift +
        (detail
          ? lerp(-0.035, clearance, smoothstep(full, 0.25, 0.7))
          : clearance * Math.min(1, v * 12)),
    );
  });
  // The seam runs down the middle of the forehead: both of its sides face alike.
  const normal = shell.getAttribute("normal");
  for (let row = 0; row <= down; row++) {
    const a = row * (across + 1);
    for (const i of [a, a + across]) normal.setXYZ(i, 0, normal.getY(i), normal.getZ(i));
  }
  if (!detail) return shell.scale(P.headW, P.headR, P.headD);
  for (const name of ["position", "normal", "uv"] as const)
    growth[name] = Array.from(shell.getAttribute(name).array);
  growth.index = Array.from(shell.index!.array);
  // The mass of an afro is a thousand coils: the shader reads them from v < 0.
  if (style === "afro") growth.uv = growth.uv.map((at, i) => (i % 2 ? -at : at));
  shell.dispose();
  return strandsOf(P, groom, false, growth);
}

export function eyePatch(P: Proportions, side: number, seed: number) {
  const f = faceMorphology(seed);
  const eye = renderedEyeMetrics(f);
  // An almond shaped lens fitted into the socket; no protruding eyeball.
  const geometry = gridSurface(20, 6, (u, v) => {
    const t = u * 2 - 1;
    const top = lidEdge(f, side * t, true);
    const bottom = lidEdge(f, side * t, false);
    const x = P.headW * (side * f.eyeSpacing + t * eye.width);
    // It runs on a little behind both rims, so no slit opens between them.
    const y =
      P.headR *
      (FACE.eye +
        side * f.eyeAsymmetry +
        mix(bottom.y - 0.01 * bottom.arch, top.y + 0.01 * top.arch, v));
    return new THREE.Vector3(
      x,
      y,
      faceSurfaceZ(P, x, y, seed) +
        // The sclera sits in the socket. The corneal dome can then project
        // naturally without turning the whole eye into a white marble.
        P.headR * (0.005 + (1 - t * t) * (0.012 + Math.sin(v * Math.PI) * 0.013)),
    );
  });
  const uv = geometry.getAttribute("uv");
  const color = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const v = uv.getY(i);
    const outer = side * (uv.getX(i) * 2 - 1);
    // The upper lid and its lashes shade the ball under them, both corners turn
    // away from the light, and the inner one ends in the pink of the caruncle.
    const shade =
      0.1 + smooth(v, 0.2, 0.9) * 0.66 + smooth(1 - v, 0.75, 1) * 0.16 + 0.4 * Math.abs(outer) ** 3;
    const pink = smooth(-outer, 0.62, 0.86) + 0.3 * Math.abs(outer) ** 4;
    color.set(
      [
        Math.max(0.24, 1 - shade * 0.86),
        Math.max(0.13, (1 - shade) * (1 - pink * 0.5)),
        Math.max(0.12, (1 - shade * 1.04) * (1 - pink * 0.56)),
      ],
      i * 3,
    );
  }
  roundNormals(geometry, P.headW * side * f.eyeSpacing, P.headW * eye.width * 1.25);
  tinted(geometry, color);
  return geometry;
}

const tinted = (geometry: THREE.BufferGeometry, colors: ArrayLike<number>) =>
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));

/** The parts of an eye lie in the hollow of the socket, and so did their normals:
 * nearly flat, they mirrored a whole softbox. An eye reflects like a ball. */
function roundNormals(geometry: THREE.BufferGeometry, x: number, radius: number, y?: number) {
  const position = geometry.getAttribute("position");
  y ??= (position.getY(0) + position.getY(position.count - 1)) / 2;
  const normal = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    normal.set((position.getX(i) - x) / radius, (position.getY(i) - y) / radius, 0);
    normal.z = Math.sqrt(Math.max(0.2, 1 - normal.lengthSq()));
    normal.normalize();
    geometry.getAttribute("normal").setXYZ(i, normal.x, normal.y, normal.z);
  }
}

/** A convex cornea, shaded at the top by the lid and its lashes: highlights
 * come from the lighting, never from a white dot attached to the eye. */
export function irisDome(P: Proportions, x: number, y: number, seed: number, radius: number) {
  // Interior rings give the lens a convex profile with radial iris UVs.
  const lens = gridSurface(24, 5, (u, v) => {
    const angle = u * Math.PI * 2,
      r = v * radius;
    const px = x + Math.cos(angle) * r,
      py = y + Math.sin(angle) * r;
    return new THREE.Vector3(
      px,
      py,
      faceSurfaceZ(P, px, py, seed) + P.headR * (0.04 + 0.013 * (1 - v * v)),
    );
  });
  // The radial grid's winding points inward; reverse once at construction.
  const indices = lens.getIndex()!;
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i);
    indices.setX(i, indices.getX(i + 2));
    indices.setX(i + 2, a);
  }
  const uv = lens.getAttribute("uv");
  const shade: number[] = [];
  for (let i = 0; i < uv.count; i++) {
    const angle = uv.getX(i) * Math.PI * 2,
      r = uv.getY(i) * 0.5;
    const up = Math.sin(angle) * r;
    uv.setXY(i, 0.5 + Math.cos(angle) * r, 0.5 + up);
    const light = 1 - 0.72 * smooth(up, -0.12, 0.34);
    shade.push(light, light, light);
  }
  tinted(lens, shade);
  roundNormals(lens, x, radius * 1.32, y);
  return lens;
}

/** Polar UV grids duplicate their centre and seam. Share the same normal at
 * those vertices so a wet eye or ear cannot acquire a black triangular wedge. */
function smoothRadialNormals(geometry: THREE.BufferGeometry, columns: number) {
  const normal = geometry.getAttribute("normal"),
    sum = new THREE.Vector3();
  for (let i = 0; i <= columns; i++)
    sum.add(new THREE.Vector3(normal.getX(i), normal.getY(i), normal.getZ(i)));
  sum.normalize();
  for (let i = 0; i <= columns; i++) normal.setXYZ(i, sum.x, sum.y, sum.z);
  for (let row = columns + 1; row < normal.count; row += columns + 1) {
    const end = row + columns;
    sum
      .set(
        normal.getX(row) + normal.getX(end),
        normal.getY(row) + normal.getY(end),
        normal.getZ(row) + normal.getZ(end),
      )
      .normalize();
    normal.setXYZ(row, sum.x, sum.y, sum.z);
    normal.setXYZ(end, sum.x, sum.y, sum.z);
  }
}

/** Helix, scapha, antihelix, concha, tragus and lobe are one sculpted surface,
 * seated flush into the temporal skull with natural posterior tilt and baked AO. */
export function sculptedEar(
  P: Proportions,
  side: number,
  detail: boolean,
  columns = detail ? 28 : 12,
  rows = detail ? 10 : 5,
) {
  const R = P.headR;
  const bump = (v: number, centre: number, width: number) =>
    Math.exp(-(((v - centre) / width) ** 2));
  const hollows: number[] = [];
  const ear = gridSurface(columns, rows, (u, v) => {
    // From the front of the ear (0) over the top and down the back to the lobe.
    const a = u * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    const posterior = Math.max(0, -cosA);
    // The rolled rim starts over the canal and dies out in the lobe; the inner
    // ridge forks under it, so the two never run as parallel rings.
    const rolled = smooth(a, 0.15, 0.9) * (1 - smooth(a, 3.7, 4.6));
    const inner = smooth(a, 0.9, 1.9) * (1 - smooth(a, 4.1, 4.7));
    const ridge = 0.5 + 0.12 * Math.max(0, sinA);
    const lobe = bump(a, 4.75, 0.55);
    const groove = rolled * bump(v, 0.73, 0.075);
    const bowl = bump(v, 0.18, 0.24) * (1 - 0.35 * Math.max(0, sinA));
    hollows.push(Math.min(1, bowl + groove * 0.8));
    const relief =
      v * (0.012 + posterior * 0.062) +
      rolled * 0.052 * bump(v, 0.88, 0.09) -
      0.02 * groove +
      inner * 0.036 * bump(v, ridge, 0.1) -
      0.034 * bowl +
      0.055 * (bump(a, 6.05, 0.4) + bump(a, -0.23, 0.4)) * bump(v, 0.52, 0.17) +
      0.022 * bump(a, 4.45, 0.3) * bump(v, 0.5, 0.1) +
      lobe * 0.024 * bump(v, 0.72, 0.2);
    // Roll the lip inward along X only. Reversing the radial grid
    // at the rim also reverses the winding on the outermost triangles.
    const depth = mix(relief - 0.012, -0.022, smooth(v, 0.9, 1));
    // Broad over the top, narrow at the lobe, nearly straight where it grows
    // out of the head: an ellipse is the ear of a doll.
    const localY = sinA * v * (0.275 + Math.max(0, -sinA) * 0.016);
    const localZ =
      cosA * v * (cosA > 0 ? 0.128 : 0.17) * (1 + 0.16 * sinA + 0.16 * lobe) - 0.018 * v * sinA;
    // Natural ~11 degree anatomical posterior ear tilt (top tilts back, lobe forward).
    const tilt = 0.19;
    const tiltedY = localY * Math.cos(tilt) - localZ * Math.sin(tilt);
    const tiltedZ = localY * Math.sin(tilt) + localZ * Math.cos(tilt);
    return new THREE.Vector3(
      // The concha must stay near the skull surface even on narrow heads.
      side * Math.max(P.headW * (EAR_ROOT - 0.034), P.headW * (EAR_ROOT + 0.006) + R * depth),
      R * (-0.1 + tiltedY),
      R * (-0.045 + tiltedZ),
    );
  });
  // Outward surface must face the corresponding side of the head.
  if (side < 0) {
    const index = ear.getIndex()!;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 2));
      index.setX(i + 2, a);
    }
  }
  const uv = ear.getAttribute("uv");
  const colors = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const warmth = bump(uv.getY(i), 0.8, 0.22) * 0.06;
    const shade = hollows[i]! * 0.5;
    colors.set([1 - shade, 1 - shade * 1.12 - warmth, 1 - shade * 1.16 - warmth * 1.3], i * 3);
  }
  ear.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  ear.computeVertexNormals();
  smoothRadialNormals(ear, columns);
  return ear;
}

/** Height of the closed mouth: it dips at the tubercle and its corners rest
 * level or a touch above the middle. Falling corners made every athlete sulk. */
const lipSeam = (f: ReturnType<typeof faceMorphology>, t: number) =>
  FACE.mouth +
  f.mouthCurl * t * t +
  0.005 * Math.sin(Math.min(1, Math.abs(t) * 1.4) * Math.PI) -
  0.0035 * Math.exp(-((t / 0.2) ** 2)) +
  t * f.mouthTilt;

export function lipPatch(P: Proportions, seed: number, lower: boolean) {
  const f = faceMorphology(seed);
  // Lower lip rows run downward.
  const lip = (u: number, v: number) => {
    const t = u * 2 - 1;
    const x = t * P.headR * f.mouthWidth;
    // Cupid's bow and its tubercle above, one full pad below.
    const height = lower
      ? 0.108 * (1 - t * t) ** 0.52
      : 0.076 * (1 - t * t) ** 0.6 +
        0.022 * Math.exp(-(((Math.abs(t) - 0.21) / 0.13) ** 2)) * (1 - t * t);
    const y =
      P.headR *
      (lipSeam(f, t) + (lower ? -1 : 1) * v * height * (0.72 + f.lipVolume * (lower ? 13 : 11)));
    const belly = Math.sin(Math.PI * v ** 0.72) * Math.sqrt(1 - v);
    return new THREE.Vector3(
      x,
      y,
      // A relaxed lip rolls out of the mouth seam and settles flush into the
      // face: the seam lies deeper than the fullest part of either lip.
      faceSurfaceZ(P, x, y, seed) +
        P.headR * (0.0008 + (1 - t * t) * (0.003 * (1 - v) + (0.004 + f.lipVolume * 0.24) * belly)),
    );
  };
  const geometry = gridSurface(24, 6, lip, lower);
  const color = new Float32Array(geometry.getAttribute("position").count * 3);
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < color.length; i += 3) {
    const u = uv.getX(i / 3),
      v = uv.getY(i / 3);
    const arch = Math.sin(u * Math.PI) ** 0.36;
    // Rose of the lip itself, never lipstick: it fades into the skin at its
    // border, and the seam is the darkest line of the whole face.
    const pigment = arch * (1 - smooth(v, 0.8, 1));
    const seam = 1 - (v === 0 ? 0.62 : v < 0.2 ? 0.2 : 0) * (0.4 + 0.6 * arch);
    color[i] = (1 - pigment * (lower ? 0.12 : 0.22)) * seam;
    color[i + 1] = (1 - pigment * (lower ? 0.37 : 0.45)) * seam;
    color[i + 2] = (1 - pigment * (lower ? 0.33 : 0.4)) * seam;
  }
  tinted(geometry, color);
  mapHeadSurfaceUv(geometry, P, seed);
  return geometry;
}

/** Match the skull's skin-map scale on an attached facial patch. A full 0–1
 * pore/sweat atlas stretched across each tiny lip produced unrelated bumps
 * and bright stripes. Signed frontal U keeps the centre continuous through
 * the repeating scalp atlas instead of interpolating across its 0/1 seam. */
export function mapHeadSurfaceUv(geometry: THREE.BufferGeometry, P: HeadShape, seed: number) {
  const points = geometry.getAttribute("position"),
    uv = geometry.getAttribute("uv");
  const normals = geometry.getAttribute("normal"),
    normal = new THREE.Vector3();
  const sample: HeadSampler = (height, angle, target) => headPoint(P, height, angle, seed, target);
  for (let i = 0; i < points.count; i++) {
    const y = points.getY(i) / P.headR;
    const ring = faceRing(y, seed);
    const angle = Math.asin(clamp(points.getX(i) / (P.headW * ring.width), -0.999, 0.999));
    if (uv.getY(i) === 1) {
      sampleHeadNormal(sample, y, angle, normal);
      normals.setXYZ(i, normal.x, normal.y, normal.z);
    }
    let u = angle / (Math.PI * 2);
    let centered = y / 1.14;
    for (let iteration = 0; iteration < 4; iteration++) {
      const theta = u * Math.PI * 2;
      u -= (theta - Math.sin(theta) * 0.6 - angle) / (Math.PI * 2 * (1 - Math.cos(theta) * 0.6));
      centered -=
        (centered * (0.7 + centered * centered * 0.3) - y / 1.14) /
        (0.7 + centered * centered * 0.9);
    }
    uv.setXY(i, u, (centered + 1) * 0.5);
  }
}

/** A shallow oral cavity lives behind the two lip surfaces.  It gives an
 * opened jaw real depth during a shout, sprint or reaction instead of showing
 * the background through a flat lip seam.  It shares the existing pupil
 * material, so it adds no material allocation per athlete. */
function mouthInterior(P: Proportions, seed: number) {
  const f = faceMorphology(seed);
  return gridSurface(20, 3, (u, v) => {
    const t = u * 2 - 1;
    const arch = Math.sin(u * Math.PI);
    const x = t * P.headR * f.mouthWidth * 0.88;
    // A relaxed mouth has a narrow seam. The jaw exposes this interior while
    // speaking; a permanently tall cavity made a neutral face look grimacing.
    const y = P.headR * (lipSeam(f, t) + (v - 0.5) * arch * 0.012);
    return new THREE.Vector3(x, y, faceSurfaceZ(P, x, y, seed) + P.headR * 0.0015);
  });
}

/** Where a beard ends: on the border of the jaw, and on a line from under the lip
 * to the sideburn. `side` is 0 on the chin and 1 before the ear. */
const beardSpan = (look: PlayerLook, side: number) => [
  -1.11 + 0.4 * smooth(side, 0.6, 0.985),
  -0.755 + (look.beard === "full" ? 0.44 : 0.4) * side ** 1.7 + 0.2 * smooth(side, 0.9, 0.995),
];
/** The border of the upper lip, `t` half mouths from its middle. */
const lipTop = (f: ReturnType<typeof faceMorphology>, t: number) =>
  lipSeam(f, t) + 0.083 * Math.max(0, 1 - t * t) ** 0.6 * (0.66 + f.lipVolume * 11);

/** Facial hair follows the jaw and cheek landmarks with a separate chin
 * volume. The softened texture border uses the same UVs in every detail tier. */
export function sculptedBeard(P: HeadShape, look: PlayerLook, detail = true) {
  const moustache = look.beard === "moustache";
  if (moustache) return sculptedMoustache(P, look, detail);
  const full = look.beard === "full";
  const geometry = gridSurface(detail ? 24 : 16, detail ? 6 : 8, (u, v) => {
    const angle = (u - 0.5) * (look.beard === "goatee" ? 0.86 : 3);
    const side = Math.abs(Math.sin(angle));
    const [bottom, top] = beardSpan(look, side) as [number, number];
    const p = headPoint(P, bottom + (top - bottom) * v, angle, look.seed);
    const chin = Math.max(0, Math.cos(angle)) ** 2;
    const taper = 1 - THREE.MathUtils.smoothstep(v, 0.7, 1);
    const lift = full
      ? taper * (0.005 + chin * Math.sin(Math.PI * v) * 0.022)
      : look.beard === "stubble"
        ? 0.0025
        : 0.003;
    p.x += P.headR * lift * Math.sin(angle);
    p.z += P.headR * (lift + 0.002) * Math.cos(angle);
    if (full) p.y -= P.headR * chin * (1 - v) ** 2 * 0.016;
    return p;
  });
  return tintBeardSurface(geometry, look, (u, v) => {
    const side = Math.abs(u * 2 - 1);
    return Math.max(
      THREE.MathUtils.smoothstep(v, 0.68, 1),
      THREE.MathUtils.smoothstep(side, 0.88, 1) * 0.85,
    );
  });
}

/** Two tapered growth lobes fit the upper lip. This replaces the projected
 * tube, whose lit circular cross section looked like a yellow pencil across
 * the face. It uses fewer triangles and the beard's existing material. */
export function sculptedMoustache(P: HeadShape, look: PlayerLook, detail = true) {
  const f = faceMorphology(look.seed);
  const geometry = hairPatch(P, look.seed, detail ? 16 : 12, 4, (u, v) => {
    const t = u * 2 - 1;
    const taper = Math.max(0.035, Math.sin(u * Math.PI) ** 0.6);
    const x = t * P.headR * (f.mouthWidth * 0.93);
    const split = Math.exp(-((t / 0.15) ** 2));
    // Taper the silhouette itself, not just its relief. The previous fixed
    // top/bottom edges left a dark rectangle at either side of the philtrum.
    // It thins out over the corners of the mouth and stands on the upper lip.
    const y =
      P.headR * (Math.max(-0.6, lipTop(f, t * 0.93)) + 0.09 * v * taper * (1 - split * 0.44));
    return [x, y, 0.002 + taper * Math.sin(v * Math.PI) * 0.0065];
  });
  tintBeardSurface(geometry, look, (u, v) => {
    const t = u * 2 - 1;
    return Math.max(
      THREE.MathUtils.smoothstep(Math.abs(v * 1.9 - 0.8), 0.45, 1),
      Math.exp(-((t / 0.12) ** 2)) * 0.6,
      THREE.MathUtils.smoothstep(Math.abs(t), 0.72, 1),
    );
  });
  return geometry;
}

function tintBeardSurface(
  geometry: THREE.BufferGeometry,
  look: PlayerLook,
  skinBlend: (u: number, v: number) => number,
) {
  const base = new THREE.Color(skinAlbedo(look.skin)).toArray(),
    tone = beardAlbedo(look.skin, look.hairColor, look.beard).toArray();
  const color: number[] = [];
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    const edge = skinBlend(uv.getX(i), uv.getY(i));
    color.push(...tone.map((fibre, c) => 1 + edge * (base[c]! / Math.max(0.0001, fibre) - 1)));
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

/** The same growth on the material of the hair, which draws every whisker: no
 * sheet of its own over the jaw, and nothing transparent to sort. Tufts stand on
 * it, down along the jaw and from the philtrum out to the corners of the mouth. */
function whiskers(P: HeadShape, look: PlayerLook, lip: boolean, patch: THREE.BufferGeometry) {
  const { smoothstep, lerp } = THREE.MathUtils;
  const shaved = look.beard === "stubble";
  const uv = patch.getAttribute("uv"),
    color = patch.getAttribute("color");
  for (let i = 0; i < uv.count; i++)
    uv.setXY(
      i,
      uv.getX(i) * 0.996 - (lip || look.beard === "goatee" ? 3.998 : 1.998),
      uv.getY(i) + (shaved ? 2 : 0),
    );
  const growth = newGrowth();
  const face = faceMorphology(look.seed);
  const sample: HeadSampler = (y, angle, target) => headPoint(P, y, angle, look.seed, target);
  const count = shaved ? 0 : lip ? 90 : look.beard === "goatee" ? 200 : 290;
  for (let k = 0; k < count; k++) {
    const u = ((k + 1) * 0.7548777) % 1,
      v = ((k + 1) * 0.5698403) % 1,
      wild = ((k + 1) * 0.3819661) % 1,
      astray = ((k + 1) * 0.2451223) % 1;
    const t = u * 2 - 1;
    let angle = t * (look.beard === "goatee" ? 0.36 : 1.42);
    const side = Math.abs(Math.sin(angle));
    // Fewer and shorter towards the cheek, and no two of one length.
    const [low, high] = beardSpan(look, side) as [number, number];
    let y = lerp(low + 0.02, high - 0.05, v ** 1.2);
    let long = lerp(0.075, 0.05, v) * (0.35 + 1.1 * wild ** 2) * (1 - 0.45 * side ** 2);
    const way = new THREE.Vector3(
      Math.sin(angle) * 0.1 + (astray - 0.5) * 0.7,
      -1,
      0.25 * Math.cos(angle),
    );
    if (lip) {
      // They reach the border of the lip, never over it.
      const edge = lipTop(face, t * 0.95);
      angle = Math.asin((t * face.mouthWidth * 0.95 * P.headR) / (P.headW * 0.71));
      y = edge + 0.016 + 0.072 * v * (1 - Math.abs(t) ** 3);
      long = (y - edge + 0.01) * (0.75 + 0.6 * wild);
      way.set(t * 1.1 + (astray - 0.5) * 0.4, -0.8, 0.1);
    }
    const root = sample(y, angle, new THREE.Vector3());
    const facing = sampleHeadNormal(sample, y, angle, new THREE.Vector3());
    way.normalize().multiplyScalar(P.headR * long);
    addLock(
      growth,
      [
        [0, 0.5, 1].map((s) =>
          root
            .clone()
            .addScaledVector(way, s)
            .addScaledVector(facing, P.headR * (0.004 + (lip ? 0.012 : 0.022) * s)),
        ),
        [facing, facing, facing],
      ],
      () => P.headR * (lip ? 0.015 : 0.021),
      TUFT_U + (k % 38),
    );
  }
  const tone = new THREE.Color(skinAlbedo(look.skin))
    .lerp(bodyHairTone(look.skin, look.hairColor), shaved ? 0.85 : 0.94)
    .toArray();
  const pigment = new THREE.Color(look.hairColor)
    .toArray()
    .map((hair, c) => tone[c]! / Math.max(0.002, hair));
  for (let i = 0; i < color.count; i++) color.setXYZ(i, ...(pigment as [number, number, number]));
  growth.color = growth.color.map((shade, i) => shade * pigment[i % 3]!);
  return count ? [patch, surfaceOf(growth)] : [patch];
}

/** Orbital tissue overlaps the limbus; a flat white eye patch alone reads as paint. */
export function eyelidSurface(P: Proportions, side: number, seed: number, upper: boolean) {
  const f = faceMorphology(seed);
  const eye = renderedEyeMetrics(f);
  const lid = (u: number, v: number) => {
    const t = u * 2 - 1;
    const { arch, y: edge } = lidEdge(f, side * t, upper);
    const x = P.headW * (side * f.eyeSpacing + t * eye.width);
    // Lash line, plate, crease, the fold of skin that hangs over it, orbit.
    const row = Math.round(v * 4);
    const reach = (upper ? [0, 0.26, 0.38, 0.54, 1] : [0, 0.24, 0.5, 0.74, 1])[row]!;
    const lift = (upper ? [0.041, 0.043, 0.027, 0.025, 0] : [0.029, 0.023, 0.012, 0.005, 0])[row]!;
    const y =
      P.headR *
      (FACE.eye +
        side * f.eyeAsymmetry +
        edge +
        (upper ? 1 : -1) * Math.max(0.03, arch) * reach * (upper ? f.lidFold : 0.056));
    return new THREE.Vector3(
      x,
      y,
      // The attached lid starts in front of the recessed sclera, then rolls
      // back into the orbital tissue. It reads as skin volume instead of a
      // second painted outline around the eye.
      faceSurfaceZ(P, x, y, seed) +
        P.headR * (0.0008 + (row < 4 ? 0.007 * (1 - v) + arch * lift : 0)),
    );
  };
  const geometry = gridSurface(24, 4, lid, !upper);
  const uv = geometry.getAttribute("uv");
  const color = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const arch = Math.sin(uv.getX(i) * Math.PI) ** 0.5;
    const row = Math.round(uv.getY(i) * 4);
    // Upper lid: the roots of the lashes, a plate in the shade of the brow and
    // a dark crease. Lower lid: a wet pink rim that catches the light.
    const shade = arch * (upper ? [0.86, 0.17, 0.46, 0.1, 0] : [0.06, 0.03, 0.06, 0.03, 0])[row]!;
    const blood = arch * (upper ? 0.05 : [0.2, 0.09, 0.07, 0.04, 0][row]!) * (row < 4 ? 1 : 0);
    color.set([1 - shade, (1 - shade) * (1 - blood), (1 - shade) * (1 - blood * 1.1)], i * 3);
  }
  tinted(geometry, color);
  // The attached eyelid is skin: sample the same pore scale and coordinates
  // as the skull instead of stretching a whole skin atlas across each lid.
  mapHeadSurfaceUv(geometry, P, seed);
  return geometry;
}

/**
 * The orbital hinge runs through the corners of the eye, a little behind them,
 * so the rim sweeps over the ball and really shuts it. Hung from the attached
 * edge, a blink moved the lashes by less than two millimetres.
 * `buildSculptedFace` authors each lid relative to this point and `rig-skin`
 * installs the matching bone there, preserving the surface in bind pose.
 */
export function eyelidPivot(P: Proportions, side: number, seed: number, upper: boolean) {
  const f = faceMorphology(seed);
  const x = P.headW * side * f.eyeSpacing;
  const y = P.headR * (FACE.eye + side * f.eyeAsymmetry + (upper ? 0.002 : -0.002));
  return new THREE.Vector3(x, y, faceSurfaceZ(P, x, y, seed) - P.headR * (upper ? 0.05 : 0.066));
}

/** Loose triangles, three corners per hair. */
function hairs(points: number[]) {
  const count = points.length / 3;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  geometry.setIndex([...points.keys()].slice(0, count));
  geometry.computeVertexNormals();
  return geometry;
}

/** Upper lashes: one tapered wing per lash, in the space of its lid. */
function lashes(P: Proportions, side: number, seed: number, pivot: THREE.Vector3) {
  const f = faceMorphology(seed);
  const eye = renderedEyeMetrics(f);
  const R = P.headR;
  const points: number[] = [];
  const at = (outer: number, out: number, up: number) => {
    const x = P.headW * (side * f.eyeSpacing + side * outer * eye.width);
    const { arch, y: edge } = lidEdge(f, outer, true);
    const y = R * (FACE.eye + side * f.eyeAsymmetry + edge);
    const z = faceSurfaceZ(P, x, y, seed) + R * (0.0078 + arch * 0.041 + out);
    points.push(x - pivot.x, y + R * up - pivot.y, z - pivot.z);
  };
  // Their roots are one dark line along the rim, heavier towards the temple.
  const root = (outer: number) =>
    [
      outer,
      0.002,
      0.001 + 0.0055 * smooth(outer, -0.9, 0.5) * (1 - smooth(outer, 0.8, 1)),
    ] as const;
  for (let i = 0; i < 24; i++) {
    const a = -0.72 + i * 0.0716,
      b = a + 0.0716;
    const long = 0.011 + 0.004 * Math.sin(i * 2.3) + 0.013 * smooth(a, -0.6, 0.7);
    const corners: (readonly [number, number, number])[] = [
      [a, 0.003, -0.003],
      [b, 0.003, -0.003],
      root(b),
      [a, 0.003, -0.003],
      root(b),
      root(a),
      [a, -0.004, -0.002],
      [b, -0.004, -0.002],
      [Math.min(1, b + 0.04), long, long * 0.34],
    ];
    // Their front faces down, to whoever stands before the athlete.
    for (const corner of side < 0 ? [...corners].reverse() : corners) at(...corner);
  }
  const geometry = hairs(points);
  // Turned from the lamps: a glint on every root read as glitter.
  geometry.getAttribute("normal").array.forEach((_, i, all) => (all[i] = i % 3 === 1 ? -1 : 0));
  return geometry;
}

/** Where a brow lies: `u` across it, `v` from its lower edge to its upper one. */
function browPoint(P: Proportions, side: number, seed: number, u: number, v: number) {
  const f = faceMorphology(seed);
  const outer = side * (u * 2 - 1);
  const x = P.headW * (side * f.eyeSpacing + (u * 2 - 1) * f.eyeWidth * 1.16);
  // A full, square head by the nose, its peak past the pupil, a thin tail.
  const taper = smooth(outer, -1.08, -0.72) * (1 - 0.72 * smooth(outer, 0.1, 1));
  const y =
    P.headR *
    (FACE.brow -
      0.02 +
      side * f.browAsymmetry +
      f.browTilt * outer +
      f.browArch * Math.exp(-(((outer - 0.28) / 0.62) ** 2)) -
      0.02 * smooth(outer, 0.4, 1) +
      (v - 0.5) * 0.066 * f.browThickness * taper);
  return [x, y, taper] as const;
}

export function eyebrowSurface(P: Proportions, side: number, seed: number) {
  return hairPatch(P, seed, 24, 4, (u, v) => {
    const [x, y] = browPoint(P, side, seed, u, v);
    return [x, y, 0.004 + Math.sin(v * Math.PI) * 0.004];
  });
}

/** The hairs of a brow over its soft shadow: they rise by the nose, lie down
 * over the arch and point at the temple, and they break its outline. */
function browHairs(P: Proportions, side: number, seed: number) {
  const rng = makeLookRng(seed ^ 0x3c6ef372);
  const R = P.headR;
  const points: number[] = [];
  const surface = (x: number, y: number, lift: number) =>
    points.push(x, y, faceSurfaceZ(P, x, y, seed) + R * lift);
  for (let i = 0; i < 170; i++) {
    const along = (i + rng()) / 170;
    const u = side > 0 ? along : 1 - along;
    // Dense along the middle, a few strays at the edges.
    const v = 0.02 + (rng() + rng()) * 0.43;
    const [x, y, taper] = browPoint(P, side, seed, u, v);
    // Hairs of the lower edge climb and those of the upper edge come down.
    const angle = mix(1, -0.26, smooth(along, 0, 0.5)) + (0.5 - v) * 0.9 + (rng() - 0.5) * 0.24;
    const length = R * (0.046 + 0.034 * rng()) * (0.45 + 0.55 * taper);
    const half = R * 0.0021;
    const dx = Math.cos(angle) * side;
    const dy = Math.sin(angle);
    surface(x - dy * half, y + dx * half, 0.0085);
    surface(x + dy * half, y - dx * half, 0.0085);
    surface(x + dx * length, y + dy * length, 0.0095);
  }
  return hairs(points);
}

/** Cut to the root, hair of any colour is a dark point inside the skin. */
export function follicleTone(look: PlayerLook, cover: number): THREE.Color {
  const skin = new THREE.Color(skinAlbedo(look.skin)),
    most = skin.toArray();
  const hair = new THREE.Color(look.hairColor).multiplyScalar(0.45).toArray();
  return skin.lerp(
    new THREE.Color().fromArray(hair.map((tone, c) => Math.min(tone, most[c]!))),
    cover,
  );
}

/** Cuts with no volume to model: they live in the scalp itself. The number is
 * how much of the skin the cut hairs cover. */
export const MACHINE_CUT: Partial<Record<PlayerLook["hairStyle"], number>> = {
  bald: 0.58,
  buzz: 0.95,
  mohawk: 0.84,
};
const SCALP_FADE = 0.9;
const scalpCover = (depth: number) => THREE.MathUtils.smoothstep(depth, -0.05, 0.12);
/** Follicles under the skin: a shaved head reads as cut hair, not as a bare
 * dome, every haircut starts from a shadow instead of a cut-out edge, and the
 * jaw of a grown man is never one flat colour with his forehead. */
function shadeFollicles(
  geometry: THREE.BufferGeometry,
  P: HeadShape,
  look: PlayerLook,
  hi: boolean,
) {
  const face = faceMorphology(look.seed);
  const skin = new THREE.Color(skinAlbedo(look.skin)).toArray();
  const full = follicleTone(look, 1).toArray();
  // A coarse shell of hair sinks into the skull here and there: under it the
  // scalp is as dark as the hair, or the gaps read as bald patches.
  const shell = look.hairStyle !== "bald" && look.hairStyle !== "buzz";
  const cut = shell && !hi ? 1 : (MACHINE_CUT[look.hairStyle] ?? SCALP_FADE);
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  const color = geometry.getAttribute("color") as THREE.BufferAttribute;
  const razor =
    0.05 +
    ((look.seed >>> 5) % 4) * 0.045 +
    ({ full: 0.2, stubble: 0.16 }[look.beard as string] ?? 0);
  const mass = { full: 0.9, goatee: 0.8, stubble: 0.48 }[look.beard as string] ?? 0;
  const depthAt = hairlineDepth(face, true);
  for (let i = 0; i < position.count; i++) {
    const angle = headAngle(uv.getX(i));
    const front = Math.cos(angle);
    const y = position.getY(i) / P.headR;
    const scalp = scalpCover(depthAt(y, angle));
    // Below the line from the sideburn to the corner of the mouth, off the lips.
    const jaw =
      THREE.MathUtils.smoothstep(-0.12 - 0.26 * Math.max(0, front) ** 2 - y, 0, 0.16) *
      THREE.MathUtils.smoothstep(front, -0.1, 0.4) *
      (1 - gauss(position.getX(i) / P.headW, y, 0, FACE.mouth, 0.24, 0.05));
    let cover = Math.max(scalp * cut, jaw * razor);
    if (hi) {
      // The mass of a beard is a shade in the skin: it has no border to show.
      const side = Math.abs(Math.sin(angle));
      const [low, high] = beardSpan(look, side) as [number, number];
      const t = position.getX(i) / P.headR / face.mouthWidth;
      const above = y - lipTop(face, t);
      cover = Math.max(
        cover,
        mass *
          (1 - 0.3 * side) *
          smooth(y, low - 0.07, low + 0.03) *
          (1 - smooth(y, high - 0.1, high + 0.04 + 0.24 * side ** 9)) *
          smooth(front, -0.1, 0.1) *
          (look.beard === "goatee" ? 1 - smooth(side, 0.26, 0.44) : 1),
        (look.beard === "none" ? 0 : mass || 0.75) *
          smooth(above, -0.012, 0.012) *
          (1 - smooth(above, 0.04, 0.11)) *
          (1 - smooth(Math.abs(t), 0.7, 1.05)) *
          smooth(front, 0, 0.1),
        // Hair keeps the light off the skin at its foot.
        shell ? 0.16 * smooth(depthAt(y, angle), -0.2, 0) : 0,
      );
    }
    // What an open mouth shows between the lips.
    const inside = hi
      ? 1 -
        0.94 *
          behindLips(position.getX(i), position.getY(i), position.getZ(i), P.headR, face.mouthWidth)
      : 1;
    for (let c = 0; c < 3; c++)
      color.setComponent(
        i,
        c,
        color.getComponent(i, c) *
          inside *
          (1 - cover + (cover * full[c]!) / Math.max(0.002, skin[c]!)),
      );
  }
  return geometry;
}

/** Head, eyes, mouth and hair, pausing between parts. */
export function* sculptedFaceSteps(
  P: Proportions,
  look: PlayerLook,
  mats: PlayerMaterials,
  hi: boolean,
  portrait = true,
  sampling?: { columns: number; rows: number },
) {
  const headSampling =
    sampling ??
    (hi ? (portrait ? { columns: 136, rows: 97 } : { columns: 80, rows: 67 }) : undefined);
  const head: RigPart[] = [
    rigPart(
      shadeFollicles(sculptedHead(P, look.seed, hi, portrait, headSampling), P, look, hi),
      mats.skin,
      undefined,
      true,
    ),
  ];
  const face: RigPart[] = [],
    eyes: RigPart[] = [],
    jaw: RigPart[] = [],
    eyelidUpperL: RigPart[] = [],
    eyelidLowerL: RigPart[] = [],
    eyelidUpperR: RigPart[] = [],
    eyelidLowerR: RigPart[] = [],
    hair: RigPart[] = [],
    hairSecondary: RigPart[] = [];
  const R = P.headR;
  const f = faceMorphology(look.seed);
  // These are shared-detail cache entries. Keeping their identities stable
  // folds matching landmarks together instead of allocating one material or
  // draw per nostril, fold, ring or catchlight.
  const eyeWhite = eyeWhiteMaterial(hi);
  const iris = irisMaterial(irisTone(look), hi);
  const pupil = pupilMaterial(hi);
  const skinDetail = skinDetailMaterial(look.skin, hi);
  yield;
  for (const side of [-1, 1]) {
    head.push(
      rigPart(
        hi && portrait ? sculptedEar(P, side, hi, 36, 14) : sculptedEar(P, side, hi),
        mats.skin,
        undefined,
        true,
      ),
    );
    const x = side * P.headW * f.eyeSpacing,
      y = R * (FACE.eye + side * f.eyeAsymmetry);
    const socketZ = faceSurfaceZ(P, x, y, look.seed);
    const z = socketZ + R * 0.0398;
    // Keep the exported dome's measurement contract intact, then sink its
    // portrait instance into the eyelid aperture. The old placement put the
    // full corneal convexity ahead of both lids, reading as a marble glued to
    // the face in the Studio close-up.
    // An adult iris is taller than the relaxed opening. Keep the peripheral
    // cornea underneath the lids, rather than shrinking the iris until the
    // upper/lower lid has nothing to occlude. The recessed rim leaves a
    // compact visible aperture in the studio instead of a toy-like disk.
    const irisRadius = R * 0.0585;
    const irisGeometry = irisDome(P, x, y, look.seed, irisRadius);
    irisGeometry.translate(0, 0, -R * 0.014);
    // Ring and pupil follow the curvature of the socket. A flat disk whose
    // centre clears the dome can still disappear along one edge on a face
    // with a deeper socket or a broader nasal bridge.
    const fitted = (geometry: THREE.BufferGeometry) => {
      const point = geometry.getAttribute("position");
      for (let i = 0; i < point.count; i++)
        point.setZ(
          i,
          point.getZ(i) +
            faceSurfaceZ(P, x + point.getX(i), y + point.getY(i), look.seed) -
            socketZ,
        );
      geometry.computeVertexNormals();
      return geometry;
    };
    const limbus = fitted(
      new THREE.TorusGeometry(irisRadius, R * 0.0011, hi ? 5 : 4, hi ? 18 : 12),
    );
    const pupilGeometry = fitted(new THREE.CircleGeometry(R * 0.0205, hi ? 18 : 12));
    roundNormals(pupilGeometry, 0, irisRadius * 1.32, 0);
    face.push(rigPart(eyePatch(P, side, look.seed), eyeWhite));
    const caruncle = new THREE.SphereGeometry(R * 0.015, 7, 5);
    tinted(caruncle, Array(48).fill([0.5, 0.21, 0.18]).flat());
    const cx = x - side * P.headW * f.eyeWidth * 0.93,
      cy = y - R * f.eyeTilt;
    yield;
    eyes.push(
      rigPart(irisGeometry, iris),
      // A limbal ring keeps a small iris legible in the ordinary match
      // camera, where the old flat eye read as a single dark pixel.
      rigPart(limbus, pupil, {
        position: [x, y, socketZ + R * 0.0265],
      }),
      rigPart(pupilGeometry, pupil, {
        position: [x, y, z],
      }),
      // The caruncle, a wet bead of flesh that rounds off the inner corner.
      rigPart(caruncle, eyeWhite, {
        position: [cx, cy, faceSurfaceZ(P, cx, cy, look.seed) + R * 0.007],
        scale: [1, 0.7, 0.3],
      }),
    );
    yield;
    const upperLid = eyelidSurface(P, side, look.seed, true);
    const lowerLid = eyelidSurface(P, side, look.seed, false);
    const upperPivot = eyelidPivot(P, side, look.seed, true);
    const lowerPivot = eyelidPivot(P, side, look.seed, false);
    // Vertices move into their own hinge space. The matching bone restores
    // this exact location in bind pose, then rotates a real orbital flap.
    upperLid.translate(-upperPivot.x, -upperPivot.y, -upperPivot.z);
    lowerLid.translate(-lowerPivot.x, -lowerPivot.y, -lowerPivot.z);
    const upperParts = side > 0 ? eyelidUpperL : eyelidUpperR;
    const lowerParts = side > 0 ? eyelidLowerL : eyelidLowerR;
    upperParts.push(rigPart(upperLid, mats.skin));
    // Not on the simple face: from there they are thinner than a pixel.
    if (hi) upperParts.push(rigPart(lashes(P, side, look.seed, upperPivot), pupil));
    lowerParts.push(rigPart(lowerLid, mats.skin));
    // Eyelids and eyebrows now have fitted surfaces. Do not allocate the
    // abandoned tube paths or resample all their face landmarks at startup.
    yield;
    const detailMaterial = skinDetail as THREE.MeshStandardMaterial;
    const browColor = bodyHairTone(look.skin, look.hairColor);
    const browSkin = new THREE.Color(skinAlbedo(look.skin));
    /** Hair pigment over the complexion, in the terms of the shared material. */
    const paint = (geometry: THREE.BufferGeometry, bare: (i: number) => number) => {
      const tone = new THREE.Color();
      const colors = new Float32Array(geometry.getAttribute("position").count * 3);
      for (let i = 0; i < colors.length / 3; i++) {
        tone.copy(browColor).lerp(browSkin, bare(i));
        colors.set(
          [
            tone.r / Math.max(0.001, detailMaterial.color.r),
            tone.g / Math.max(0.001, detailMaterial.color.g),
            tone.b / Math.max(0.001, detailMaterial.color.b),
          ],
          i * 3,
        );
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      return geometry;
    };
    const brow = eyebrowSurface(P, side, look.seed);
    const browUv = brow.getAttribute("uv");
    paint(brow, (i) => {
      const outer = side * (browUv.getX(i) * 2 - 1);
      const edge = Math.max(
        smooth(Math.abs(browUv.getY(i) * 2 - 1), 0.2, 1),
        smooth(outer, 0.72, 1),
        1 - smooth(outer, -1, -0.6),
      );
      const cover = portrait && hi ? 0.6 : 0.86;
      return 1 - cover * (1 - edge);
    });
    face.push(rigPart(brow, detailMaterial));
    if (hi && portrait)
      face.push(
        rigPart(
          paint(browHairs(P, side, look.seed), (i) => (i % 3 === 2 ? 0.66 : 0.22)),
          detailMaterial,
        ),
      );
    yield;
    // The nostril is a dark hollow painted on the slope under the wing; a flat
    // disc in front of it was a bead on the end of the nose.
    const nx = (f.noseDeviation + side * f.noseWidth * 0.66) * P.headW,
      ny = R * (f.noseTip - 0.098);
    const nostril = new THREE.RingGeometry(0, 1, hi ? 12 : 7, 2);
    const nostrilPoint = nostril.getAttribute("position");
    const nostrilTone: number[] = [];
    for (let i = 0; i < nostrilPoint.count; i++) {
      const px = nostrilPoint.getX(i),
        py = nostrilPoint.getY(i);
      const x = nx + px * P.headW * f.noseWidth * 0.31,
        y = ny + R * (py * 0.022 - side * px * 0.014);
      nostrilPoint.setXYZ(i, x, y, faceSurfaceZ(P, x, y, look.seed) + R * 0.007);
      const rim = smooth(Math.hypot(px, py), 0.45, 1);
      detailMaterial.color.toArray().forEach((own, c) => {
        nostrilTone.push(mix(0.14, (browSkin.toArray()[c]! * 0.8) / own, rim));
      });
    }
    nostril.computeVertexNormals();
    tinted(nostril, nostrilTone);
    face.push(rigPart(nostril, skinDetail));
  }
  yield;
  face.push(rigPart(lipPatch(P, look.seed, false), mats.skin));
  if (hi) {
    // Upper teeth: out of sight behind the closed lips, all that an open mouth
    // showed before was a black hole.
    const teeth = gridSurface(16, 1, (u, v) => {
      const t = u * 2 - 1;
      const x = t * R * f.mouthWidth * 0.72;
      const y = R * (FACE.mouth + 0.03 * v - 0.008 + 0.012 * t * t);
      return new THREE.Vector3(x, y, faceSurfaceZ(P, x, y, look.seed) - R * (0.012 + 0.03 * t * t));
    });
    const own = (skinDetail as THREE.MeshStandardMaterial).color;
    const enamel = Array.from({ length: 34 }, (_, i) => {
      // Shaded towards the cheeks, with a dark joint between one and the next.
      const tone = (0.5 - 0.3 * Math.abs((i % 17) / 8 - 1) ** 2) * (i % 2 ? 1 : 0.8);
      return [tone / own.r, (tone * 0.92) / own.g, (tone * 0.8) / own.b];
    });
    tinted(teeth, enamel.flat());
    face.push(rigPart(teeth, skinDetail));
  }
  // The integrated head surface already sculpts nasolabial folds and philtrum.
  // Overlay tubes intersected the skin and left dotted seams in close-ups.
  // The hinge is behind the lower face; keep what hangs on it in its rest
  // position while opening the jaw around that anatomical pivot.
  const hinge = { position: [0, R * 0.18, P.headD * 0.26] as [number, number, number] };
  // The detailed skull is already dark behind the lips, down to the throat.
  if (!hi) jaw.push(rigPart(mouthInterior(P, look.seed), pupil, hinge));
  jaw.push(rigPart(lipPatch(P, look.seed, true), mats.skin, hinge));
  if (hi && look.earring)
    face.push(
      rigPart(new THREE.SphereGeometry(R * 0.041, 8, 8), goldMaterial(hi), {
        position: [P.headW * (EAR_ROOT + 0.047), -R * 0.36, R * 0.01],
      }),
    );

  yield;
  if (look.beard !== "none")
    for (const lip of look.beard === "moustache" ? [true] : [false, true]) {
      const patch = (lip ? sculptedMoustache : sculptedBeard)(P, look, hi);
      if (hi)
        for (const growth of whiskers(P, look, lip, patch)) hair.push(rigPart(growth, mats.hair));
      else hair.push(rigPart(patch, beardMaterial(look.skin, look.hairColor, look.beard)));
    }
  yield;
  if (look.hairStyle !== "bald") {
    const { triangles, sections, ...shell } = HAIR_DETAIL[portrait ? "portrait" : "match"];
    // A tail, plaits and dreads swing free on a bone of their own.
    const free = { ponytail: 0.4, braids: 0.45, dreads: 1 }[look.hairStyle as string] ?? 0;
    // The fitted scalp remains fully lit in the beauty pass. Its thin shell
    // does not need to duplicate the head silhouette in the shadow map.
    if (look.hairStyle !== "buzz")
      hair.push(
        rigPart(
          sculptedHair(
            P,
            look,
            hi,
            hi ? { ...shell, sections, triangles: triangles * (1 - free) } : headSampling,
          ),
          mats.hair,
        ),
      );
    if (look.hairStyle === "bun")
      hair.push(
        rigPart(
          new THREE.SphereGeometry(R * 0.29, 12, 10),
          mats.hair,
          {
            position: KNOT.bun!.clone()
              .multiply(new THREE.Vector3(P.headW, R, P.headD))
              .toArray(),
          },
          true,
        ),
      );
    if (free)
      (hi ? hairSecondary : hair).push(
        rigPart(
          strandsOf(P, groomOf(look, true, hi ? triangles * free : 900, sections)),
          mats.hair,
        ),
      );
    if (look.headband)
      hair.push(
        rigPart(
          new THREE.TorusGeometry(R * 0.935, R * 0.026, 6, 44),
          headbandMaterial(look.headbandColor, hi),
          {
            // A flat strip of cloth from the forehead to under the occiput.
            position: [0, R * 0.5, -P.headD * 0.044],
            rotation: [Math.PI / 2 - 0.12, 0, 0],
            scale: [P.headW / R, P.headD / R, 2.6],
          },
        ),
      );
  }
  return {
    head,
    face,
    eyes,
    jaw,
    eyelidUpperL,
    eyelidLowerL,
    eyelidUpperR,
    eyelidLowerR,
    hair,
    hairSecondary,
  };
}

export function buildSculptedFace(...input: Parameters<typeof sculptedFaceSteps>) {
  return finishBuild(sculptedFaceSteps(...input));
}
