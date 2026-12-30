import * as THREE from "three";
import type { PlayerLook, Proportions } from "./player-model";
import { FACE, faceMorphology, irisTone, skinAlbedo } from "./player-morphology";
import {
  eyebrowSurface,
  eyelidSurface,
  eyePatch,
  faceSurfaceZ,
  lipPatch,
  mapHeadSurfaceUv,
} from "./player-sculpt";
import type { MatchFace } from "./rig-body";
import { rigPart, type RigPart } from "./rig-geometry";
import { bodyHairTone } from "./rig-materials";

/**
 * Eyes, brows and mouth for a match athlete, drawn with the head itself.
 * The animated face lives in its own meshes and only opens in close-ups; until
 * then the head was a blank mask. These parts carry their pigment as vertex
 * colour over the shared skin material, so they add vertices and no draw.
 */
export function matchFaceParts(
  P: Proportions,
  look: PlayerLook,
  skinMaterial: THREE.Material,
): RigPart[] {
  const skin = new THREE.Color(skinAlbedo(look.skin));
  const morphology = faceMorphology(look.seed);
  const R = P.headR;
  const parts: RigPart[] = [];
  /** Replaces the skin pigment: the material multiplies its own colour back. */
  const paint = (
    geometry: THREE.BufferGeometry,
    pigmentAt: (u: number, v: number, target: THREE.Color) => THREE.Color,
    keepShade = false,
  ) => {
    const uv = geometry.getAttribute("uv");
    const shade = geometry.getAttribute("color") as THREE.BufferAttribute | undefined;
    const colors = new Float32Array(uv.count * 3);
    const pigment = new THREE.Color();
    for (let i = 0; i < uv.count; i++) {
      pigmentAt(uv.getX(i), uv.getY(i), pigment);
      for (let channel = 0; channel < 3; channel++) {
        const tone = pigment.toArray()[channel]!;
        const own = skin.toArray()[channel]!;
        colors[i * 3 + channel] =
          (tone / Math.max(0.002, own)) * (keepShade && shade ? shade.getComponent(i, channel) : 1);
      }
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return geometry;
  };
  /** Behind the animated copy, so a close-up simply covers this one. */
  const add = (geometry: THREE.BufferGeometry, mapped = false) => {
    if (!mapped) mapHeadSurfaceUv(geometry, P, look.seed);
    parts.push(rigPart(geometry, skinMaterial, { position: [0, 0, -R * 0.004] }));
  };

  // In the shade of the brow the white of an eye is a grey, never the
  // brightest thing on the field.
  const white = new THREE.Color("#a8a099").lerp(skin, 0.25);
  const iris = new THREE.Color(irisTone(look)).multiplyScalar(0.7);
  const dark = new THREE.Color("#0d0806");
  const lash = skin.clone().multiplyScalar(0.2).lerp(dark, 0.45);
  const hair = bodyHairTone(look.skin, look.hairColor).lerp(dark, 0.35);
  for (const side of [-1, 1] as const) {
    add(paint(eyePatch(P, side, look.seed), (_u, _v, target) => target.copy(white), true));
    const x = side * P.headW * morphology.eyeSpacing;
    const y = R * (FACE.eye + side * morphology.eyeAsymmetry);
    const disc = new THREE.RingGeometry(0, R * 0.062, 14, 3);
    const position = disc.getAttribute("position");
    const radial = disc.getAttribute("uv");
    for (let i = 0; i < position.count; i++) {
      const px = x + position.getX(i);
      const py = y + position.getY(i);
      const reach = Math.hypot(position.getX(i), position.getY(i)) / (R * 0.062);
      radial.setXY(i, reach, 0);
      position.setXYZ(i, px, py, faceSurfaceZ(P, px, py, look.seed) + R * 0.032);
    }
    disc.computeVertexNormals();
    // Pupil, iris and the dark ring that makes an eye readable from afar.
    add(
      paint(disc, (reach, _v, target) =>
        reach < 0.34 ? target.copy(dark) : target.copy(iris).lerp(dark, reach > 0.9 ? 0.8 : 0),
      ),
    );
    for (const upper of [true, false]) {
      const lid = eyelidSurface(P, side, look.seed, upper);
      const row = lid.getAttribute("position");
      // `eyelidSurface` keeps its skin UVs; rows run from the lash line to the
      // skull, so the first of five rows is the edge of the eye.
      const columns = row.count / 5;
      const shade = lid.getAttribute("color") as THREE.BufferAttribute;
      if (upper)
        for (let i = 0; i < columns; i++)
          shade.setXYZ(
            i,
            lash.r / Math.max(0.002, skin.r),
            lash.g / Math.max(0.002, skin.g),
            lash.b / Math.max(0.002, skin.b),
          );
      add(dim(lid, 0.9), true);
    }
    // A real brow is two pixels tall at match distance: give it a little more.
    const brow = eyebrowSurface(P, side, look.seed);
    const row = brow.getAttribute("position");
    const middle = R * (FACE.brow - 0.01 + side * morphology.browAsymmetry);
    for (let i = 0; i < row.count; i++) {
      const y = middle + (row.getY(i) - middle) * 1.1;
      row.setY(i, y);
      row.setZ(i, faceSurfaceZ(P, row.getX(i), y, look.seed) + R * 0.018);
    }
    brow.computeVertexNormals();
    add(
      paint(brow, (u, v, target) => {
        // Thin at both edges, with skin between the hairs: no stroke of ink.
        const edge = Math.max(
          THREE.MathUtils.smoothstep(Math.abs(v * 2 - 1), 0.4, 1),
          THREE.MathUtils.smoothstep(Math.abs(u * 2 - 1), 0.7, 1),
        );
        const gap = 0.1 + 0.16 * Math.abs(Math.sin(u * 61 + v * 9));
        return target.copy(hair).lerp(skin, Math.max(gap, edge * 0.85));
      }),
    );
  }
  const vermilion = skin.clone().lerp(new THREE.Color("#8f3a35"), 0.42);
  for (const lower of [false, true]) {
    const lip = lipPatch(P, look.seed, lower);
    const shade = lip.getAttribute("color") as THREE.BufferAttribute;
    const columns = 25;
    for (let i = 0; i < shade.count; i++) {
      const row = Math.floor(i / columns) / (shade.count / columns - 1);
      const mouth = Math.sin(((i % columns) / (columns - 1)) * Math.PI) ** 0.6;
      const tint = mouth * (1 - THREE.MathUtils.smoothstep(row, 0.5, 1)) * 0.75;
      const seam = row === 0 ? 0.42 : 1;
      shade.setXYZ(
        i,
        THREE.MathUtils.lerp(1, vermilion.r / skin.r, tint) * seam,
        THREE.MathUtils.lerp(1, vermilion.g / skin.g, tint) * seam,
        THREE.MathUtils.lerp(1, vermilion.b / skin.b, tint) * seam,
      );
    }
    // Below the seam by a hair, so that all of it hangs on the jaw.
    if (lower) lip.translate(0, -R * 0.012, -R * 0.005);
    add(lip, true);
  }
  return parts;
}

/**
 * Occlusion a face really has: sockets, the sides of the nose, below the lip
 * and jaw. The studio lights it; a match head of ninety pixels needs it baked.
 */
export function deepenMatchHead(geometry: THREE.BufferGeometry, P: Proportions, seed: number) {
  const face = faceMorphology(seed);
  const position = geometry.getAttribute("position");
  const color = geometry.getAttribute("color") as THREE.BufferAttribute;
  const bell = (value: number, centre: number, width: number) =>
    Math.exp(-(((value - centre) / width) ** 2));
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i)) / P.headW;
    const y = position.getY(i) / P.headR;
    const front = THREE.MathUtils.smoothstep(position.getZ(i) / P.headD, 0.1, 0.6);
    const socket = bell(x, face.eyeSpacing, 0.2) * bell(y, FACE.eye + 0.05, 0.09);
    const nose =
      bell(x, 0.2, 0.07) * bell(y, -0.22, 0.2) + bell(x, 0, 0.16) * bell(y, -0.47, 0.045);
    const lip = bell(x, 0, 0.24) * bell(y, -0.78, 0.05);
    const cheek = bell(x, 0.66, 0.15) * bell(y, -0.45, 0.22);
    const under = THREE.MathUtils.smoothstep(-y, 0.82, 1.1);
    const shade =
      1 - front * (socket * 0.34 + nose * 0.22 + lip * 0.16 + cheek * 0.12) - under * 0.36;
    color.setXYZ(
      i,
      color.getX(i) * (shade * 0.94 + 0.06),
      color.getY(i) * shade,
      color.getZ(i) * shade,
    );
  }
  return geometry;
}

function dim(geometry: THREE.BufferGeometry, shade: number) {
  // The lashes hang on a lid too, and carry no pigment to shade.
  const color = geometry.getAttribute("color") as THREE.BufferAttribute | undefined;
  if (color) for (let i = 0; i < color.array.length; i++) color.array[i]! *= shade;
  return geometry;
}

/** Shades the head and draws the face on it, one main-thread step at a time. */
export const matchFace: MatchFace = function* (head, P, look, skin, lids, neck) {
  deepenMatchHead(head[0]!.geometry, P, look.seed);
  // The lids stay lit like a studio portrait and shone inside the dark socket.
  for (const { geometry } of lids) dim(geometry, 0.86);
  // The neck stands in the shade of the jaw, and was the palest skin of all.
  for (const { geometry } of neck) dim(geometry, 0.84);
  yield;
  head.push(...matchFaceParts(P, look, skin));
  yield;
};
