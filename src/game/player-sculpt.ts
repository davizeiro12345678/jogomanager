import { finishBuild } from "./build-steps";
import * as THREE from "three";
import type { PlayerLook, Proportions } from "./player-model";
import { makeLookRng } from "./player-model";
import { FACE, faceMorphology, irisTone, skinAlbedo } from "./player-morphology";
import type { PlayerMaterials } from "./player-materials";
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

// Chin, jaw angle, cheekbones, temples and crown: half breadth, half depth and
// centre of each level, from the average adult skull (155 mm across the
// parietals, 138 mm at the cheekbones, 112 mm at the angles of the jaw).
const HEAD_PROFILE = [
  [-1.14, 0.012, 0.012, 0.33],
  [-1.09, 0.27, 0.275, 0.31],
  [-1, 0.432, 0.455, 0.235],
  [-0.86, 0.582, 0.58, 0.155],
  [-0.68, 0.684, 0.682, 0.097],
  [-0.48, 0.726, 0.752, 0.036],
  [-0.25, 0.774, 0.822, -0.012],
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
  const t = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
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

/** The hair shell and a few portrait-only roots need the same irregular,
 * receded hairline.  Sharing this curve prevents a strand from floating under
 * the fitted scalp when a player changes style in the studio. */
function fittedHairlineY(angle: number, face: ReturnType<typeof faceMorphology>, detail: boolean) {
  const front = Math.max(0, Math.cos(angle));
  const across = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
  const edgeNoise = detail
    ? 0.021 * Math.sin(angle * 11 + face.parting * 2.7) +
      0.004 * Math.sin(angle * 23 - face.parting * 4.1)
    : 0;
  // A hairline crosses the forehead nearly level, recedes a little at the
  // corners, drops down the temple to a sideburn before the ear, passes over
  // the ear and falls behind it to the nape.
  const { smoothstep } = THREE.MathUtils;
  const forehead =
    0.7 + face.hairline + 0.035 * smoothstep(across, 0.3, 0.72) - 0.012 * Math.cos(angle * 7);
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
    width: face.eyeWidth * 0.98,
    opening: face.eyeOpening * 0.94,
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
    (face.temple - 1) * Math.exp(-(((y - 0.5) / 0.25) ** 2));
  ring.depth *= 1 + (face.cranialDepth - 1) * Math.exp(-(((y - 0.16) / 0.85) ** 2));
  return ring;
}

export function headPoint(
  P: HeadShape,
  y: number,
  angle: number,
  seed = 0,
  target = new THREE.Vector3(),
) {
  const ring = faceRing(THREE.MathUtils.clamp(y, -1.14, 1.14), seed);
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
    THREE.MathUtils.smoothstep(Math.abs(lateral), 0.78, 0.99) *
    (1 - THREE.MathUtils.smoothstep(Math.abs(y + 0.09), 0.16, y < -0.09 ? 0.7 : 0.4));
  const x = lateral * (ring.width + Math.max(0, EAR_ROOT - ring.width) * temporal);
  const front = Math.max(0, Math.cos(angle));
  // The border of the mandible climbs from the chin to its angle below the ear.
  // What lies under that border is throat: it turns in towards the neck, and
  // that turn is the jaw line every side view was missing.
  const side = Math.abs(lateral);
  const border = -1.06 + 0.4 * THREE.MathUtils.smoothstep(side, 0.6, 0.985);
  const throat =
    0.17 *
    THREE.MathUtils.smoothstep(side, 0.5, 0.92) *
    THREE.MathUtils.smoothstep(border - y, -0.05, 0.3);
  // Back-of-skull vertices have no frontal relief. Avoid evaluating the
  // orbital/nasal gaussians that are multiplied by zero on this hemisphere.
  if (front === 0) {
    // Below the occiput the nape belongs to the neck: the skull turns inside
    // it instead of ending in the rim of a bowl.
    const nape =
      0.34 *
      THREE.MathUtils.smoothstep(-y, 0.4, 1) *
      THREE.MathUtils.smoothstep(-Math.cos(angle), 0, 0.6);
    return target.set(
      x * (1 - Math.max(throat, nape)) * P.headW,
      y * P.headR,
      (ring.center + Math.cos(angle) * ring.depth * (1 - nape * 0.35)) * P.headD,
    );
  }
  const noseX = x - f.noseDeviation;
  // Separate bridge, soft dorsum, rounded tip and alar wings read as an
  // athletic adult nose in both frontal and three-quarter studio views.
  const noseBridge = f.noseProjection * 0.6 * gauss(noseX, y, 0, -0.11, f.noseWidth * 0.62, 0.3);
  const noseTip = f.noseProjection * 0.72 * gauss(noseX, y, 0, -0.325, f.noseWidth * 0.78, 0.105);
  const alar =
    0.05 *
    (gauss(Math.abs(noseX), y, f.noseWidth * 0.8, -0.355, 0.052, 0.062) +
      gauss(Math.abs(noseX), y, f.noseWidth * 0.56, -0.405, 0.042, 0.045));
  const nasalRoot = -0.03 * gauss(noseX, y, 0, 0.105, f.noseWidth * 0.75, 0.095);
  const columella = 0.02 * gauss(noseX, y, 0, -0.435, f.noseWidth * 0.4, 0.055);
  const nose = noseBridge + noseTip + alar + nasalRoot + columella;
  const eyeX = Math.abs(x) - f.eyeSpacing;
  const sockets = -0.07 * gauss(eyeX, y, -0.01, FACE.eye + 0.005, 0.225, 0.15);
  const brows = 0.036 * gauss(eyeX, y, 0.01, FACE.brow, 0.25, 0.085);
  const browRidge = 0.016 * gauss(Math.abs(x), y, 0.15, FACE.brow - 0.01, 0.15, 0.08);
  const cheeks =
    0.05 * gauss(Math.abs(x), y, 0.47, -0.225, 0.22, 0.16) * (1 + Math.sign(x) * f.cheekAsymmetry);
  const zygoma = 0.034 * gauss(Math.abs(x), y, 0.6, -0.15, 0.14, 0.1);
  const buccalHollow = -0.03 * gauss(Math.abs(x), y, 0.5, -0.56, 0.14, 0.17);
  const muzzle = 0.034 * gauss(x, y, 0, FACE.mouth + 0.02, 0.27, 0.15);
  const philtrum = -0.018 * gauss(x, y, 0, -0.52, 0.04, 0.06);
  // Two soft rolls of flesh meet in the seam; the lip patches ride on them.
  const lips =
    0.022 * gauss(x, y, 0, FACE.mouth + 0.042, 0.17, 0.034) +
    0.03 * gauss(x, y, 0, FACE.mouth - 0.05, 0.15, 0.04) -
    0.02 * gauss(x, y, 0, FACE.mouth, 0.23, 0.018);
  const chin = 0.06 * f.chinProjection * gauss(x, y, 0, -0.955, 0.24 * f.chinWidth, 0.115);
  const nasolabial = -0.018 * gauss(Math.abs(x), y, 0.29, -0.53, 0.06, 0.15);
  const lipFossa = -0.034 * gauss(x, y, 0, -0.8, 0.25, 0.055);
  const temples = -0.03 * gauss(Math.abs(x), y, 0.72, 0.22, 0.13, 0.22);
  // A broad transition from the orbital rim into the cheek avoids the
  // continuous bright ridge created by a narrow, deep under-eye groove.
  const lowerOrbit = -0.014 * gauss(eyeX, y, -0.03, -0.095, 0.17, 0.06);
  const masseter = 0.03 * gauss(Math.abs(x), y, 0.62, -0.56, 0.13, 0.17);
  // A face is flatter than an ellipse between the outer corners of the eyes and
  // turns to the temples over the cheekbone.
  const across =
    front ** THREE.MathUtils.lerp(0.74, 0.92, THREE.MathUtils.smoothstep(y, 0.35, 0.95));
  return target.set(
    x * (1 - throat) * P.headW,
    y * P.headR,
    (ring.center +
      across * ring.depth * (1 - throat * 0.5) +
      front ** 3 *
        (nose +
          sockets +
          brows +
          browRidge +
          cheeks +
          zygoma +
          buccalHollow +
          muzzle +
          philtrum +
          lips +
          chin +
          nasolabial +
          lipFossa +
          temples +
          lowerOrbit +
          masseter)) *
      P.headD,
  );
}

export function faceSurfaceZ(P: HeadShape, x: number, y: number, seed = 0) {
  const ring = faceRing(y / P.headR, seed);
  const angle = Math.asin(THREE.MathUtils.clamp(x / (P.headW * ring.width), -0.999, 0.999));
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
      THREE.MathUtils.smoothstep(
        (x / (headR * width * 0.92)) ** 2 + ((y / headR - FACE.mouth + 0.005) / 0.062) ** 2,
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
    const clamped = THREE.MathUtils.clamp(height, -1.14, 1.14);
    let ring = rings.get(clamped);
    if (!ring) {
      ring = faceRing(clamped, seed);
      rings.set(clamped, ring);
    }
    return headPointOnRing(P, height, angle, ring, face, target);
  };
  const geometry = gridSurface(
    columns,
    sampling?.rows ?? (detail ? (portrait ? 102 : 68) : 20),
    (u, v) => {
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
  const surfaceNormal = new THREE.Vector3();
  const complexion = new Float32Array(positions.count * 3);
  for (let i = 0; i < positions.count; i++) {
    const angle = headAngle(uv.getX(i)),
      height = positions.getY(i) / P.headR;
    sampleHeadNormal(sample, height, angle, surfaceNormal);
    normal.setXYZ(i, surfaceNormal.x, surfaceNormal.y, surfaceNormal.z);
    const x = positions.getX(i) / P.headW;
    const y = positions.getY(i) / P.headR;
    const front = Math.max(0, positions.getZ(i) / P.headD);
    // Subtle blood flow in cheeks/nose, cooler sockets and warmer temples.
    // Baked linear multipliers preserve every skin tone and add no draw calls.
    const cheek = Math.exp(-(((Math.abs(x) - 0.52) / 0.25) ** 2) - ((y + 0.29) / 0.26) ** 2);
    const nose = Math.exp(-((x / 0.17) ** 2) - ((y + 0.35) / 0.16) ** 2);
    const socket = Math.exp(-(((Math.abs(x) - 0.35) / 0.2) ** 2) - ((y + 0.01) / 0.16) ** 2);
    const frontal = Math.min(1, front);
    const noseX = x - face.noseDeviation;
    const nostril = gauss(Math.abs(noseX), y, face.noseWidth * 0.62, -0.418, 0.036, 0.04);
    const orbitalWarmth = gauss(Math.abs(x), y, face.eyeSpacing, -0.055, 0.19, 0.08);
    const cheekbone = gauss(Math.abs(x), y, 0.53, -0.13, 0.19, 0.104);
    const warmth = (cheek * 0.071 + nose * 0.043 + orbitalWarmth * 0.031) * frontal;
    // Local albedo, not a fake lighting lobe: warm vascular areas and the
    // lightly desaturated malar ridge remain coherent under moving lights.
    const pigmentLift = cheekbone * frontal * 0.041;
    const nasalFold = gauss(Math.abs(x), y, 0.18, -0.4, 0.06, 0.08);
    const philtrum = gauss(x, y, 0, -0.52, 0.045, 0.07);
    const chinFossa = gauss(x, y, 0, -0.8, 0.25, 0.05);
    const bridge = gauss(Math.abs(x), y, 0.115, -0.06, 0.055, 0.22);
    const jawline = gauss(Math.abs(x), y, 0.61, -0.76, 0.2, 0.12);
    const subJaw = gauss(x, y, 0, -1.04, 0.58, 0.12);
    const templeShade = gauss(Math.abs(x), y, 0.72, 0.24, 0.14, 0.24);
    const shade =
      (nostril * 0.108 +
        subJaw * 0.048 +
        socket * 0.088 +
        bridge * 0.024 +
        jawline * 0.042 +
        templeShade * 0.022 +
        nasalFold * 0.03 +
        philtrum * 0.036 +
        chinFossa * 0.029) *
      Math.min(1, front);
    // Keep complexion strictly inside [0.802, 1.0] to preserve skin-tone identity
    // and portrait complexion invariants across every seeded head.
    complexion.set(
      [
        THREE.MathUtils.clamp(1 - shade + pigmentLift, 0.8, 1),
        THREE.MathUtils.clamp(1 - shade - warmth + pigmentLift * 0.9, 0.8, 1),
        THREE.MathUtils.clamp(1 - shade - warmth * 1.3 + pigmentLift * 0.84, 0.8, 1),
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

/** Fitted hairline with a tapered fade, directional locks and matte volume. */
export function sculptedHair(
  P: HeadShape,
  look: PlayerLook,
  detail = true,
  sampling?: { columns: number; rows: number },
) {
  const style = look.hairStyle;
  const f = faceMorphology(look.seed);
  // Coarser shells cut chords through the skull: without extra clearance the
  // parting and the nape sank under the skin and left bald patches.
  const clearance = (sampling?.columns ?? (detail ? 96 : 18)) < 90 ? 0.014 : 0.004;
  const depthAt = hairlineDepth(f, detail);
  const depths: number[] = [];
  const crests: number[] = [];
  const geometry = gridSurface(
    // Spend the extra vertices on close athletes only. The scalp is one
    // continuous surface, so strand relief below does not add meshes/draws.
    sampling?.columns ?? (detail ? 96 : 18),
    sampling?.rows ?? (detail ? 56 : 10),
    (u, v) => {
      const angle = headAngle(u);
      const front = Math.max(0, Math.cos(angle));
      const temples = Math.abs(Math.sin(angle));
      const hairline = fittedHairlineY(angle, f, detail);
      const y = hairline + (1.14 - hairline) * v;
      const p = headPoint(P, y, angle, look.seed);
      const depth = v === 0 ? 0 : depthAt(y, angle);
      depths.push(depth);
      // Clear the skin by a fraction of a millimetre. A constant radial
      // inflation at the pole turned the crown into a blunt helmet rim.
      const minimumRadius = Math.hypot(p.x, p.z) + P.headR * 0.003 * Math.sin(v * Math.PI);
      // A mohawk is one crest from the forehead to the nape.
      const crest = style === "mohawk" ? Math.exp(-((p.x / (P.headW * 0.26)) ** 4)) : 1;
      crests.push(crest);
      // An afro leaves the hairline at once, as a ball does; cut hair lies down.
      const fade =
        style === "afro"
          ? Math.sqrt(THREE.MathUtils.clamp(depth / 0.4, 0, 1))
          : crest *
            THREE.MathUtils.smoothstep(v, 0, 0.22) *
            THREE.MathUtils.smoothstep(depth, 0, 0.11);
      const textured = style === "curly" || style === "afro";
      const volume =
        style === "braids"
          ? 0.011
          : style === "afro"
            ? 0
            : style === "curly"
              ? 0.135
              : style === "medium"
                ? 0.095
                : style === "mohawk"
                  ? 0.36
                  : 0.042;
      // Modern footballer tapered side fade: tighter above the ears and nape,
      // blooming naturally into layered crown volume and a swept frontal quiff.
      const crown = THREE.MathUtils.smoothstep(v, 0.18, 0.86);
      const sideFade =
        style === "afro"
          ? 1
          : THREE.MathUtils.lerp(0.28, 1.0, THREE.MathUtils.smoothstep(v, 0.1, 0.44)) *
            // Clippers leave the sides close to the skull; what stands up is on top.
            (1 -
              temples ** 1.6 *
                (1 - THREE.MathUtils.smoothstep(y, 0.5, 0.98)) *
                (style === "medium" ? 0.56 : 0.86));
      const quiff =
        !textured && (style === "short" || style === "medium")
          ? (style === "medium" ? 0.08 : 0.046) *
            (0.82 + 0.42 * Math.sin(angle * 2 + f.parting * 1.4 + v)) *
            front ** 1.6 *
            Math.exp(-(((v - 0.54) / 0.28) ** 2))
          : 0;
      const strands = detail
        ? textured
          ? // Curls stand out at random. Waves of any kind drew combed ridges.
            0.07 * Math.abs((Math.sin((u % 1) * 1229.8 + v * 5632.7) * 437.585) % 1)
          : (style === "braids" ? 0.005 : 0.024) *
            Math.sin(angle * 17 + v * 8 + f.parting * 3) *
            Math.sin(v * Math.PI) *
            (0.45 + 0.55 * crown) *
            sideFade
        : 0;
      // Taper the frontal temples and cut a sculpted seeded part through the
      // crown so short and medium cuts break away from a smooth helmet cap.
      const partAngle = f.parting * 0.42;
      const wrappedPart = Math.atan2(Math.sin(angle - partAngle), Math.cos(angle - partAngle));
      const partGroove =
        detail && !textured ? 0.03 * Math.exp(-((wrappedPart / 0.24) ** 2)) * crown : 0;
      // Directional bundled lock relief carved into the scalp shell itself.
      const grainFade = detail ? fade * THREE.MathUtils.smoothstep(v, 0.1, 0.34) : 0;
      const grainFlow = angle - partAngle + (1 - v) * (textured ? 0.16 : 0.34);
      const grain = textured
        ? 0
        : grainFade *
          (0.011 * Math.cos(grainFlow * 14 + v * 2.5) +
            0.006 * Math.cos(grainFlow * 26 - v * 3.2) +
            0.002 * Math.cos(grainFlow * 45 + v * 5));
      const templeTaper = 1 - front * temples ** 1.35 * (style === "afro" ? 0.1 : 0.42);
      const foreheadInset =
        style === "afro" ? 0 : 0.012 * front ** 2 * THREE.MathUtils.smoothstep(v, 0.06, 0.34);
      const shell =
        1 +
        Math.max(
          clearance,
          0.007 +
            grain * sideFade +
            (volume * look.hairVolume * sideFade + quiff + strands) * fade * templeTaper -
            partGroove -
            foreheadInset,
        );
      p.x *= shell;
      p.z *= shell;
      const ordinaryLift = (volume * (0.18 + crown * 0.4) + quiff * 0.8) * fade * sideFade;
      p.y +=
        P.headR *
        ((textured ? volume * fade * 0.72 : ordinaryLift) +
          (style === "short" || style === "medium" ? 0.022 * front * v * (1 - v) * 4 : 0));
      if (style === "afro") {
        // It grows the same length all round: a ball, whatever skull is inside.
        const centre = P.headR * 0.3;
        p.y -= centre;
        const reach = P.headR * (1.12 + 0.12 * look.hairVolume + strands);
        p.multiplyScalar(1 + fade * Math.max(0, reach / p.length() - 1));
        p.y += centre;
      }
      const sweep =
        P.headR * (0.044 + f.parting * 0.058) * Math.sin(v * Math.PI) * front * fade * templeTaper;
      // Hair combed across leaves the scalp on one side only. Moving the whole
      // shell pushed the other temple under the skin, down to a single line.
      const towards = (Math.sign(sweep) * p.x) / P.headW;
      p.x += sweep * THREE.MathUtils.smoothstep(towards, -0.55, 0.2);
      const radius = Math.hypot(p.x, p.z);
      if (radius < minimumRadius && radius > 1e-6) {
        p.x *= minimumRadius / radius;
        p.z *= minimumRadius / radius;
      }
      return p;
    },
  );
  // Directional locks carry baked valley AO, parting depth and crown sheen lift.
  const uv = geometry.getAttribute("uv");
  if (!detail) return geometry;
  const colors = new Float32Array(uv.count * 3);
  const partAngle = f.parting * 0.42;
  const hair = new THREE.Color(look.hairColor).toArray();
  const bare = follicleTone(look, 0).toArray();
  const cut = follicleTone(look, 1).toArray();
  for (let i = 0; i < uv.count; i++) {
    const angle = headAngle(uv.getX(i));
    const v = uv.getY(i);
    const wrappedPart = Math.atan2(Math.sin(angle - partAngle), Math.cos(angle - partAngle));
    const partShade =
      Math.exp(-((wrappedPart / 0.2) ** 2)) * THREE.MathUtils.smoothstep(v, 0.2, 0.85) * 0.16;
    const lock =
      0.86 +
      0.11 * Math.cos((angle - partAngle) * 14 + (1 - v) * 4.5) +
      0.05 * Math.cos((angle - partAngle) * 29 - v * 3);
    const root = 1 - 0.16 * Math.exp(-((v / 0.18) ** 2));
    const crownLift = 1 + 0.08 * THREE.MathUtils.smoothstep(v, 0.48, 0.92);
    const value = THREE.MathUtils.clamp(lock * root * crownLift - partShade, 0.68, 1.0);
    // Barber's fade: the sides and the nape grow out of the scalp tone, while
    // the fringe keeps a short edge. The rim of the shell was a painted cap.
    const side = 1 - THREE.MathUtils.smoothstep(Math.cos(angle), 0.2, 0.75);
    const fade =
      1 -
      THREE.MathUtils.smoothstep(crests[i]!, 0.02, 0.3) *
        THREE.MathUtils.smoothstep(depths[i]!, 0, 0.07 + side * (style === "afro" ? 0.08 : 0.3));
    // The rim takes the tone of the scalp it lies on, or it is a drawn line.
    const cover = scalpCover(depths[i]!) * (MACHINE_CUT[style] ?? SCALP_FADE);
    colors.set(
      hair.map(
        (tone, c) =>
          value * (1 - fade) +
          (fade * THREE.MathUtils.lerp(bare[c]!, cut[c]!, cover)) / Math.max(0.002, tone),
      ),
      i * 3,
    );
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function curve(points: THREE.Vector3[], radius: number, segments = 14) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 5, false);
}

/** Hair hangs in a lock that swells below its root and thins to a tip. */
function hangingLock(points: THREE.Vector3[], radius: number, segments: number, blunt = 3) {
  const path = new THREE.CatmullRomCurve3(points);
  const lock = new THREE.TubeGeometry(path, segments, radius, 6, false);
  const position = lock.getAttribute("position");
  const centre = new THREE.Vector3(),
    point = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / 7) / segments;
    const girth = 0.72 + 0.4 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) - 0.98 * t ** blunt;
    point.fromBufferAttribute(position, i).sub(path.getPointAt(t, centre)).multiplyScalar(girth);
    position.setXYZ(i, centre.x + point.x, centre.y + point.y, centre.z + point.z);
  }
  return lock;
}

export function eyePatch(P: Proportions, side: number, seed: number) {
  const f = faceMorphology(seed);
  const eye = renderedEyeMetrics(f);
  // An almond shaped lens fitted into the socket; no protruding eyeball.
  const geometry = gridSurface(20, 6, (u, v) => {
    const t = u * 2 - 1;
    const aperture = Math.sin(u * Math.PI) ** 0.78;
    const x = P.headW * (side * f.eyeSpacing + t * eye.width * 0.94);
    const y =
      P.headR * (FACE.eye + side * f.eyeAsymmetry + side * t * 0.012) +
      // Use the very same rim as the attached lids. The narrower old sclera
      // left a skin gap at its corners and exposed a complete circular iris.
      aperture * P.headR * (v * 0.96 - 0.5) * eye.opening;
    return new THREE.Vector3(
      x,
      y,
      faceSurfaceZ(P, x, y, seed) +
        // The sclera sits in the socket. The corneal dome can then project
        // naturally without turning the whole eye into a white marble.
        P.headR * (0.011 + aperture * Math.sin(v * Math.PI) * 0.019),
    );
  });
  const uv = geometry.getAttribute("uv");
  const color = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    const arch = Math.sin(u * Math.PI) ** 0.78;
    // Upper-eyelid cast shadow across top 35% of sclera + warm inner lacrimal
    // caruncle eliminate the staring-doll white band without extra draws.
    const upperCast = THREE.MathUtils.smoothstep(v, 0.35, 0.95) * 0.5 * arch;
    const lowerRim = THREE.MathUtils.smoothstep(1 - v, 0.62, 1.0) * 0.13 * arch;
    const cornerShade = 0.3 * (1 - arch);
    const shade = upperCast + lowerRim + cornerShade;
    const inner = side > 0 ? 1 - u : u;
    const caruncle = 0.18 * THREE.MathUtils.smoothstep(inner, 0.68, 1);
    color.set(
      [
        Math.max(0.42, 1 - shade * 0.88),
        Math.max(0.37, 1 - shade - caruncle * 0.34),
        Math.max(0.35, 1 - shade - caruncle * 0.56),
      ],
      i * 3,
    );
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
  return geometry;
}

/** A convex corneal surface follows the socket normal; highlights come from
 * the lighting rather than a painted white dot attached to the eye. */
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
  for (let i = 0; i < uv.count; i++) {
    const angle = uv.getX(i) * Math.PI * 2,
      r = uv.getY(i) * 0.5;
    uv.setXY(i, 0.5 + Math.cos(angle) * r, 0.5 + Math.sin(angle) * r);
  }
  lens.computeVertexNormals();
  smoothRadialNormals(lens, 24);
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

/** Helix, antihelix, concha, tragus and lobe are one sculpted surface,
 * seated flush into the temporal skull with natural posterior tilt and baked AO. */
export function sculptedEar(P: Proportions, side: number, detail: boolean) {
  const R = P.headR;
  const ear = gridSurface(detail ? 28 : 12, detail ? 10 : 5, (u, row) => {
    // Roll the lip inward along X only. Reversing the radial grid
    // at the rim also reverses the winding on the outermost triangles.
    const fold = THREE.MathUtils.smoothstep(row, 0.82, 1);
    const v = row;
    const a = u * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    const lobe = Math.max(0, -sinA);
    const posterior = Math.max(0, -cosA);
    const helix = Math.exp(-(((v - 0.84) / 0.13) ** 2)) * (0.6 + 0.4 * posterior);
    const antihelix = Math.exp(-(((v - 0.48) / 0.13) ** 2)) * (0.55 + sinA * 0.25);
    const concha = -0.022 * Math.exp(-(((v - 0.28) / 0.2) ** 2));
    const tragus = 0.018 * Math.max(0, cosA) ** 3 * Math.exp(-(((v - 0.36) / 0.18) ** 2));
    // Seat the anterior root flush inside the temporal plane and flare only the
    // posterior helix rim outward so the ear never floats as a detached flap.
    const flare = v * (0.012 + posterior * 0.048);
    const rim =
      -0.015 + flare + helix * 0.045 + antihelix * v * 0.028 + concha + tragus + lobe * v * 0.01;
    const depth = THREE.MathUtils.lerp(rim, -0.022, fold);
    const localY = sinA * v * (0.275 + lobe * 0.016);
    const localZ = cosA * v * 0.158;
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
    const v = uv.getY(i);
    const conchaAo = Math.exp(-(((v - 0.26) / 0.24) ** 2)) * 0.16;
    const rootAo = (1 - THREE.MathUtils.smoothstep(v, 0, 0.2)) * 0.08;
    const warmth = Math.exp(-(((v - 0.78) / 0.22) ** 2)) * 0.045;
    const shade = conchaAo + rootAo;
    colors.set(
      [
        Math.max(0.76, 1 - shade),
        Math.max(0.74, 1 - shade - warmth),
        Math.max(0.72, 1 - shade - warmth * 1.3),
      ],
      i * 3,
    );
  }
  ear.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  ear.computeVertexNormals();
  smoothRadialNormals(ear, detail ? 28 : 12);
  return ear;
}

export function lipPatch(P: Proportions, seed: number, lower: boolean) {
  const f = faceMorphology(seed);
  // Lower lip rows run downward.
  const lip = (u: number, v: number) => {
    const t = u * 2 - 1;
    const x = t * P.headR * f.mouthWidth;
    const arch = Math.sin(u * Math.PI);
    const seam = FACE.mouth + 0.01 * (1 - t * t) + t * f.mouthTilt;
    const cupid = 0.018 * Math.exp(-(((Math.abs(t) - 0.28) / 0.17) ** 2));
    const cornerDip = 0.003 * THREE.MathUtils.smoothstep(Math.abs(t), 0.68, 1);
    const fullness = 0.62 + f.lipVolume * 14.5;
    const lipHeight = (lower ? 0.094 : 0.053 + cupid) * fullness;
    const y =
      P.headR * (seam + (lower ? -1 : 1) * arch * v * lipHeight - (lower ? 1 : -1) * cornerDip * v);
    return new THREE.Vector3(
      x,
      y,
      faceSurfaceZ(P, x, y, seed) +
        // A relaxed lip rolls out of the mouth seam and settles flush into
        // the face. The former half-sine projected by almost the lip's own
        // height, making two bright cylindrical ridges under the key light.
        P.headR *
          (0.0008 +
            arch *
              (0.008 * (1 - v) ** 2 +
                f.lipVolume * (lower ? 0.6 : 0.5) * Math.sin(v * Math.PI) * (1 - v))),
    );
  };
  const geometry = gridSurface(24, 6, lip, lower);
  const color = new Float32Array(geometry.getAttribute("position").count * 3);
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < color.length; i += 3) {
    const u = uv.getX(i / 3),
      v = uv.getY(i / 3);
    const arch = Math.sin(u * Math.PI) ** 0.65;
    const pigment = arch * (1 - THREE.MathUtils.smoothstep(v, 0.7, 1));
    const seam = (1 - THREE.MathUtils.smoothstep(v, 0, 0.18)) * arch * 0.072;
    // Richer warm vermilion fades cleanly into corners and outer attachment
    // while keeping the outer row (v=1) flush at (1,1,1) with shared skin.
    color[i] = 1 - pigment * (lower ? 0.1 : 0.17) - seam;
    color[i + 1] = 1 - pigment * (lower ? 0.46 : 0.5) - seam;
    color[i + 2] = 1 - pigment * (lower ? 0.38 : 0.42) - seam * 0.72;
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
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
    const angle = Math.asin(
      THREE.MathUtils.clamp(points.getX(i) / (P.headW * ring.width), -0.999, 0.999),
    );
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
    const y = P.headR * (FACE.mouth + 0.001 + t * f.mouthTilt + (v - 0.5) * arch * 0.016);
    return new THREE.Vector3(x, y, faceSurfaceZ(P, x, y, seed) + P.headR * 0.0025);
  });
}

/** Facial hair follows the jaw and cheek landmarks with a separate chin
 * volume. The softened texture border uses the same UVs in every detail tier. */
export function sculptedBeard(P: HeadShape, look: PlayerLook, detail = true) {
  const moustache = look.beard === "moustache";
  if (moustache) return sculptedMoustache(P, look, detail);
  const full = look.beard === "full";
  const geometry = gridSurface(detail ? 40 : 16, detail ? 18 : 8, (u, v) => {
    const angle = (u - 0.5) * (look.beard === "goatee" ? 0.86 : 3);
    const side = Math.abs(Math.sin(angle));
    const bottom = -1.115 + side ** 2 * 0.2;
    // A smooth, tapered cheek line with a restrained seeded break-up avoids
    // the ruler-straight mask that made every beard look painted on.
    const edge = detail
      ? Math.sin(angle * 7 + (look.seed % 31)) * 0.005 +
        Math.sin(angle * 17 - (look.seed % 19)) * 0.002
      : 0;
    // Keep growth below the lower vermilion at the centre, then rise along
    // the jaw toward the sideburns. The former flat central edge crossed the
    // relaxed mouth and turned the lower face into a dark hemispherical cap.
    // Before the ear it climbs into the sideburn instead of ending on the cheek.
    const cheekRise =
      (full ? 0.44 : 0.4) * side ** 1.7 + 0.19 * THREE.MathUtils.smoothstep(side, 0.92, 0.995);
    const top = -0.755 + cheekRise + edge;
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
    const centre = -0.549 - t * t * 0.03 + split * 0.008;
    const halfHeight = 0.056 * taper * (1 - split * 0.44);
    const y = P.headR * (centre + (v * 2 - 1) * halfHeight + t * f.mouthTilt * 0.45);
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
  // Whiskers as thick as those of the beard, not its whole map on one lip.
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.18 + 0.4, uv.getY(i) * 0.2 + 0.3);
  return geometry;
}

function tintBeardSurface(
  geometry: THREE.BufferGeometry,
  look: PlayerLook,
  skinBlend: (u: number, v: number) => number,
) {
  const base = new THREE.Color(skinAlbedo(look.skin)),
    tone = beardAlbedo(look.skin, look.hairColor, look.beard);
  const color = new Float32Array(geometry.getAttribute("position").count * 3);
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) {
    const edge = skinBlend(uv.getX(i), uv.getY(i));
    for (let c = 0; c < 3; c++) {
      const skin = c === 0 ? base.r : c === 1 ? base.g : base.b;
      const fibre = c === 0 ? tone.r : c === 1 ? tone.g : tone.b;
      color[i * 3 + c] = 1 + edge * (skin / Math.max(0.0001, fibre) - 1);
    }
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

/** Orbital tissue overlaps the limbus; a flat white eye patch alone reads as paint. */
export function eyelidSurface(P: Proportions, side: number, seed: number, upper: boolean) {
  const f = faceMorphology(seed);
  const eye = renderedEyeMetrics(f);
  const lid = (u: number, v: number) => {
    const t = u * 2 - 1,
      arch = Math.max(0.012, Math.sin(u * Math.PI) ** 0.8);
    const x = P.headW * (side * f.eyeSpacing + t * eye.width * 0.94);
    const rim = eye.opening * (upper ? 0.46 : 0.5);
    const fold = upper ? 0.044 : 0.028;
    const y =
      P.headR *
      (FACE.eye +
        side * f.eyeAsymmetry +
        side * t * 0.012 +
        (upper ? 1 : -1) * arch * (rim + v * fold));
    // Subtle upper tarsal crease relief that vanishes cleanly at the v=1 skull seam.
    const tarsalCrease = upper
      ? -0.0038 *
        arch *
        gauss(v, 0, 0.52, 0, 0.14, 1) *
        (1 - THREE.MathUtils.smoothstep(v, 0.72, 1))
      : 0;
    return new THREE.Vector3(
      x,
      y,
      // The attached lid starts in front of the recessed sclera, then rolls
      // back into the orbital tissue. It reads as skin volume instead of a
      // second painted outline around the eye.
      faceSurfaceZ(P, x, y, seed) +
        P.headR *
          (THREE.MathUtils.lerp(
            0.007 + arch * (0.021 + (1 - v) ** 2 * 0.018),
            0.0008,
            THREE.MathUtils.smoothstep(v, 0.64, 1),
          ) +
            tarsalCrease),
    );
  };
  const geometry = gridSurface(24, 4, lid, !upper);
  const uv = geometry.getAttribute("uv");
  const color = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const arch = Math.sin(uv.getX(i) * Math.PI) ** 0.8;
    const v = uv.getY(i);
    // Warm dark lash-line rim on the upper eyelid frames the eye naturally;
    // attached edge (v=1) settles back to (1,1,1) for seamless skull transition.
    const lash = upper ? (1 - THREE.MathUtils.smoothstep(v, 0.2, 0.5)) * arch * 0.86 : 0;
    const rim = (1 - THREE.MathUtils.smoothstep(v, 0, 0.75)) * arch * (upper ? 0.16 : 0.12);
    // The lid lies in the shade of the brow. Lit like the cheek, it stared.
    const crease = upper ? gauss(v, 0, 0.6, 0, 0.26, 1) * arch * 0.2 : 0;
    color.set(
      [
        Math.max(0.09, 1 - rim * 0.45 - lash - crease),
        Math.max(0.07, 1 - rim - lash - crease * 1.1),
        Math.max(0.06, 1 - rim * 1.12 - lash - crease * 1.15),
      ],
      i * 3,
    );
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
  // The attached eyelid is skin: sample the same pore scale and coordinates
  // as the skull instead of stretching a whole skin atlas across each lid.
  mapHeadSurfaceUv(geometry, P, seed);
  return geometry;
}

/**
 * The orbital hinge sits at the lid's attached edge, not at its geometric
 * centre. `buildSculptedFace` authors each lid relative to this point and
 * `rig-skin` installs the matching bone at the same point, preserving the
 * authored surface exactly in bind pose.
 */
export function eyelidPivot(P: Proportions, side: number, seed: number, upper: boolean) {
  const f = faceMorphology(seed);
  const eye = renderedEyeMetrics(f);
  const x = P.headW * side * f.eyeSpacing;
  const y =
    P.headR *
    (FACE.eye +
      side * f.eyeAsymmetry +
      (upper ? 1 : -1) * (eye.opening * (upper ? 0.46 : 0.5) + (upper ? 0.044 : 0.028)));
  return new THREE.Vector3(x, y, faceSurfaceZ(P, x, y, seed) + P.headR * 0.0008);
}

export function eyebrowSurface(P: Proportions, side: number, seed: number) {
  const f = faceMorphology(seed);
  const eye = renderedEyeMetrics(f);
  return hairPatch(P, seed, 24, 4, (u, v) => {
    const t = u * 2 - 1;
    const x = P.headW * (side * f.eyeSpacing + t * eye.width * 1.12);
    const outer = Math.max(0, side * t);
    const inner = Math.max(0, -side * t);
    // Natural, straighter athletic male brow: full medial head, restrained arch, clean tail.
    const taper =
      Math.max(0.06, Math.sin(u * Math.PI) ** 0.55) * (1.08 - outer * 0.36 + inner * 0.1);
    const arch = 0.012 * Math.exp(-(((t + side * 0.16) / 0.62) ** 2));
    const tailDrop = 0.018 * THREE.MathUtils.smoothstep(outer, 0.28, 1);
    const hairRelief = 0.0014 * Math.sin(u * Math.PI * 19 + v * 2.4) * Math.sin(v * Math.PI);
    const y =
      P.headR *
      (FACE.brow -
        0.012 +
        side * f.browAsymmetry +
        arch -
        tailDrop +
        side * (u - 0.5) * 0.012 +
        (v - 0.5) * 0.074 * taper);
    return [x, y, 0.006 + Math.sin(v * Math.PI) * 0.005 + hairRelief];
  });
}

/** Cut to the root, hair of any colour is a dark point inside the skin. */
export function follicleTone(look: PlayerLook, cover: number): THREE.Color {
  const skin = new THREE.Color(skinAlbedo(look.skin));
  const hair = new THREE.Color(look.hairColor).multiplyScalar(0.45);
  return skin
    .clone()
    .lerp(
      hair.setRGB(
        ...([0, 1, 2].map((c) => Math.min(hair.toArray()[c]!, skin.toArray()[c]!)) as [
          number,
          number,
          number,
        ]),
      ),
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
const SCALP_FADE = 0.7;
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
  const razor = 0.05 + ((look.seed >>> 5) % 4) * 0.045;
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
    const cover = Math.max(scalp * cut, jaw * razor);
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
    (hi ? (portrait ? { columns: 136, rows: 102 } : { columns: 80, rows: 68 }) : undefined);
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
    head.push(rigPart(sculptedEar(P, side, hi), mats.skin, undefined, true));
    const x = side * P.headW * f.eyeSpacing,
      y = R * (FACE.eye + side * f.eyeAsymmetry);
    const socketZ = faceSurfaceZ(P, x, y, look.seed);
    const z = socketZ + R * 0.043;
    // Keep the exported dome's measurement contract intact, then sink its
    // portrait instance into the eyelid aperture. The old placement put the
    // full corneal convexity ahead of both lids, reading as a marble glued to
    // the face in the Studio close-up.
    // An adult iris is taller than the relaxed opening. Keep the peripheral
    // cornea underneath the lids, rather than shrinking the iris until the
    // upper/lower lid has nothing to occlude. The recessed rim leaves a
    // compact visible aperture in the studio instead of a toy-like disk.
    const irisRadius = R * 0.061;
    const irisGeometry = irisDome(P, x, y, look.seed, irisRadius);
    irisGeometry.translate(0, 0, -R * 0.014);
    const limbus = new THREE.TorusGeometry(irisRadius, R * 0.0011, hi ? 5 : 4, hi ? 18 : 12);
    const limbusPosition = limbus.getAttribute("position");
    for (let i = 0; i < limbusPosition.count; i++) {
      const px = limbusPosition.getX(i),
        py = limbusPosition.getY(i);
      limbusPosition.setZ(
        i,
        limbusPosition.getZ(i) + faceSurfaceZ(P, x + px, y + py, look.seed) - socketZ,
      );
    }
    limbus.computeVertexNormals();
    // The pupil also follows the local socket curvature. A flat disk whose
    // centre clears the dome can still disappear along one edge on a face
    // with a deeper socket or a broader nasal bridge.
    const pupilGeometry = new THREE.CircleGeometry(R * 0.022, hi ? 18 : 12);
    const pupilPosition = pupilGeometry.getAttribute("position");
    for (let i = 0; i < pupilPosition.count; i++) {
      const px = pupilPosition.getX(i),
        py = pupilPosition.getY(i);
      pupilPosition.setZ(i, faceSurfaceZ(P, x + px, y + py, look.seed) - socketZ);
    }
    pupilGeometry.computeVertexNormals();
    face.push(rigPart(eyePatch(P, side, look.seed), eyeWhite));
    yield;
    eyes.push(
      rigPart(irisGeometry, iris),
      // A limbal ring keeps a small iris legible in the ordinary match
      // camera, where the old flat eye read as a single dark pixel.
      rigPart(limbus, pupil, {
        position: [x, y, socketZ + R * 0.031],
      }),
      rigPart(pupilGeometry, pupil, {
        position: [x, y, z],
      }),
      // A small physical catchlight is intentionally geometry instead of a
      // painted texture: it follows the animated eye bone and works with all
      // skin/eye combinations, including the medium detail model.
      rigPart(new THREE.SphereGeometry(R * 0.0054, hi ? 8 : 6, hi ? 6 : 5), eyeWhite, {
        position: [x - side * R * 0.011, y + R * 0.011, socketZ + R * 0.052],
        scale: [1, 1, 0.36],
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
    lowerParts.push(rigPart(lowerLid, mats.skin));
    // Eyelids and eyebrows now have fitted surfaces. Do not allocate the
    // abandoned tube paths or resample all their face landmarks at startup.
    yield;
    const browGeometry = eyebrowSurface(P, side, look.seed);
    const detailMaterial = skinDetail as THREE.MeshStandardMaterial;
    const browColor = bodyHairTone(look.skin, look.hairColor);
    const browSkin = new THREE.Color(skinAlbedo(look.skin));
    const browColors = new Float32Array(browGeometry.getAttribute("position").count * 3);
    const browUv = browGeometry.getAttribute("uv");
    for (let i = 0; i < browColors.length; i += 3) {
      const u = browUv.getX(i / 3),
        v = browUv.getY(i / 3);
      const edge = Math.max(
        THREE.MathUtils.smoothstep(Math.abs(v * 2 - 1), 0.52, 1),
        THREE.MathUtils.smoothstep(Math.abs(u * 2 - 1), 0.78, 1),
      );
      const strand = 0.92 + 0.08 * Math.sin(u * Math.PI * 24 + v * 3);
      const skinBlend = 0.12 + edge * 0.88;
      browColors[i] =
        THREE.MathUtils.lerp(browColor.r * strand, browSkin.r, skinBlend) /
        Math.max(0.001, detailMaterial.color.r);
      browColors[i + 1] =
        THREE.MathUtils.lerp(browColor.g * strand, browSkin.g, skinBlend) /
        Math.max(0.001, detailMaterial.color.g);
      browColors[i + 2] =
        THREE.MathUtils.lerp(browColor.b * strand, browSkin.b, skinBlend) /
        Math.max(0.001, detailMaterial.color.b);
    }
    browGeometry.setAttribute("color", new THREE.BufferAttribute(browColors, 3));
    face.push(rigPart(browGeometry, detailMaterial));
    // A recessed oval opening reads as a nostril; the old projected sphere
    // made two charcoal beads sit on the end of the nose in close-up.
    const nx = f.noseDeviation * P.headW + side * R * f.noseWidth * 0.5,
      ny = -R * 0.425;
    const nostril = new THREE.CircleGeometry(R * 0.0155, hi ? 10 : 7);
    nostril.setAttribute(
      "color",
      new THREE.BufferAttribute(
        new Float32Array(nostril.getAttribute("position").count * 3).fill(0.16),
        3,
      ),
    );
    face.push(
      rigPart(nostril, skinDetail, {
        position: [nx, ny, faceSurfaceZ(P, nx, ny, look.seed) + R * 0.0045],
        scale: [1.28, 0.54, 1],
      }),
    );
  }
  yield;
  const lips: THREE.Vector3[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = (i / 12) * 2 - 1,
      x = t * R * f.mouthWidth;
    const y = R * (FACE.mouth + 0.003 + 0.009 * (1 - t * t) + t * f.mouthTilt);
    lips.push(new THREE.Vector3(x, y, faceSurfaceZ(P, x, y, look.seed) + R * 0.008));
  }
  face.push(
    rigPart(lipPatch(P, look.seed, false), mats.skin),
    rigPart(curve(lips, R * 0.00082, hi ? 16 : 10), skinDetail),
  );
  // The integrated head surface already sculpts nasolabial folds and philtrum.
  // Overlay tubes intersected the skin and left dotted seams in close-ups.
  jaw.push(
    rigPart(mouthInterior(P, look.seed), pupil, {
      // Match the lower lip's authored face-space offset before the jaw bone
      // rotates, so it remains recessed behind the lips at rest.
      position: [0, R * 0.18, P.headD * 0.26],
    }),
    rigPart(lipPatch(P, look.seed, true), mats.skin, {
      // The hinge is behind the lower face; keep the authored lip in its rest
      // position while opening the jaw around that anatomical pivot.
      position: [0, R * 0.18, P.headD * 0.26],
    }),
  );
  if (hi && look.earring)
    face.push(
      rigPart(new THREE.SphereGeometry(R * 0.041, 8, 8), goldMaterial(hi), {
        position: [P.headW * (EAR_ROOT + 0.047), -R * 0.36, R * 0.01],
      }),
    );

  yield;
  if (look.beard !== "none") {
    const moustache = look.beard === "moustache";
    const beard = sculptedBeard(P, look, hi);
    // The skull already contributes the macro shadow. Fine beard fibres do
    // not need their own shadow-map draw, which keeps a fully accessorized
    // portrait athlete inside the hero draw budget.
    hair.push(rigPart(beard, beardMaterial(look.skin, look.hairColor, look.beard, hi)));
    if (!moustache) {
      hair.push(
        rigPart(
          sculptedMoustache(P, look, hi),
          beardMaterial(look.skin, look.hairColor, look.beard, hi),
        ),
      );
    }
  }
  yield;
  if (look.hairStyle !== "bald") {
    // The fitted scalp remains fully lit in the beauty pass. Its thin shell
    // does not need to duplicate the head silhouette in the shadow map.
    if (look.hairStyle !== "buzz")
      hair.push(
        rigPart(
          sculptedHair(
            P,
            look,
            hi,
            hi ? (portrait ? { columns: 96, rows: 72 } : { columns: 72, rows: 32 }) : headSampling,
          ),
          mats.hair,
        ),
      );
    if (look.hairStyle === "bun")
      hair.push(
        rigPart(
          new THREE.SphereGeometry(R * 0.3, 12, 10),
          mats.hair,
          { position: [0, R * 0.48, -R * 0.91], scale: [1, 0.88, 0.8] },
          true,
        ),
      );
    if (look.hairStyle === "ponytail")
      (hi ? hairSecondary : hair).push(
        rigPart(
          hangingLock(
            [
              new THREE.Vector3(0, R * 0.42, -R * 0.94),
              new THREE.Vector3(0, R * 0.3, -R * 1.18),
              new THREE.Vector3(R * 0.02, -R * 0.12, -R * 1.27),
              new THREE.Vector3(R * 0.08, -R * 0.68, -R * 1.17),
            ],
            R * 0.15,
            14,
          ),
          mats.hair,
        ),
      );

    if (look.hairStyle === "dreads" || look.hairStyle === "braids") {
      const rng = makeLookRng(look.seed);
      const lockCount = hi ? 18 : 12;
      for (let i = 0; i < lockCount; i++) {
        // Distribute locks around the posterior and lateral crown, sweeping
        // naturally behind the ears instead of hanging vertically over the cheeks.
        const t = (i + 0.5) / lockCount;
        const sideSign = i % 2 === 0 ? 1 : -1;
        const angle = t < 0.34 ? sideSign * (1.28 + (t / 0.34) * 0.52) : Math.PI + (t - 0.67) * 2.6;
        const root = headPoint(P, 0.76 + rng() * 0.14, angle, look.seed).multiplyScalar(1.03);
        const midAngle = angle + (Math.cos(angle) > -0.2 ? sideSign * 0.28 : 0);
        const mid = headPoint(P, 0.2 + rng() * 0.12, midAngle, look.seed).multiplyScalar(1.1);
        // Push swept lateral locks clearly behind the ears (z <= -0.18 * headD).
        mid.z = Math.min(mid.z, -P.headD * (0.22 + rng() * 0.18));
        const end = mid.clone();
        end.y = -R * (0.36 + rng() * 0.46);
        end.x *= 1.04 + (rng() - 0.5) * 0.08;
        end.z -= R * (0.14 + rng() * 0.18);
        const strand = hangingLock(
          [root, mid, end],
          R * (look.hairStyle === "braids" ? 0.042 : 0.052),
          12,
          18,
        );
        // The scalp mask fades its hairline, but must not cut an open slice
        // through the circumference of a tubular lock using that same atlas.
        const strandUv = strand.getAttribute("uv");
        const strandColor = new Float32Array(strandUv.count * 3);
        for (let vertex = 0; vertex < strandUv.count; vertex++) {
          const tv = strandUv.getY(vertex);
          strandUv.setY(vertex, 0.2 + tv * 0.66);
          const twist = 0.86 + 0.12 * Math.sin(tv * Math.PI * 10 + i);
          strandColor.set([twist, twist, twist], vertex * 3);
        }
        strand.setAttribute("color", new THREE.BufferAttribute(strandColor, 3));
        (hi ? hairSecondary : hair).push(rigPart(strand, mats.hair));
      }
    }
    if (look.headband)
      hair.push(
        rigPart(
          new THREE.TorusGeometry(R * 0.91, R * 0.038, 6, 24),
          headbandMaterial(look.headbandColor, hi),
          {
            position: [0, R * 0.39, -R * 0.025],
            rotation: [Math.PI / 2, 0, 0],
            scale: [P.headW / R, 1, P.headD / R],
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
