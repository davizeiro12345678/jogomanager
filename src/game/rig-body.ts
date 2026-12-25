// ============================================================================
//  rig-body.ts
//  Corpo do atleta em malha mesclada por junta.
//
//  Esta é a tradução fiel do rig que vivia inline no JSX de `PlayerRig.tsx`.
//  Cada volume continua existindo — com a mesma posição, rotação, escala,
//  material e comportamento de sombra — mas as peças que compartilham a mesma
//  junta e o mesmo material são cozidas numa malha só (`mergeRigParts`).
//
//  Um atleta sai de ~117 malhas para ~45 em LOD 0 (e ~30 nas LODs distantes,
//  onde rosto/dedos/cadarços ficam ocultos). A animação não muda: as juntas
//  continuam sendo os mesmos grupos, com os mesmos pivôs.
//
//  Função pura: não cria contexto WebGL e pode ser testada em Node.
// ============================================================================

import * as THREE from "three";

import type { Proportions, PlayerLook } from "./player-model";
import type { PlayerMaterials } from "./player-materials";
import { looseShirtHem, shadeUnderHem } from "./loose-shirt";
import { sculptedFaceSteps } from "./player-sculpt";
import { footballShorts, SHORTS_HEM } from "./player-shorts";
import { FINGER_CENTERS_Y, FINGER_LENGTHS, FINGER_RADII, fingerX } from "./player-hands";
import {
  armbandMaterial,
  studMaterial,
  tapeMaterial,
  tattooMaterial,
  undershirtMaterial,
} from "./rig-materials";
import {
  anatomicalLimb,
  anatomicalFinger,
  anatomicalNail,
  tailoredSleeve,
  shoulderSleeve,
  SLEEVE_CUFF,
  wrappedBand,
  anatomicalSection,
  neckSurface,
  palmSurface,
  athleticTorsoSurface,
  tailoredJerseySurface,
  clothSurface,
  fittedLimbCover,
  footballThigh,
  trouserLeg,
  forearmTattooSurface,
  footballBoot,
  footballBootUpperY,
  footballBootStuds,
  footballBootTongue,
  mergeRigParts,
  rigPart,
  refreshSurfaceNormals,
  type RigMesh,
  type RigPart,
} from "./rig-geometry";
import { finishBuild, type BuildSteps } from "./build-steps";

/** Segmentação por qualidade, como no rig original. */
export interface RigSegments {
  radial: number;
  cap: number;
}

export type MatchFace = (
  head: RigPart[],
  P: Proportions,
  look: PlayerLook,
  skin: THREE.Material,
  lids: RigPart[],
  neck: RigPart[],
) => BuildSteps<void>;

export interface RigBodyContext {
  P: Proportions;
  look: PlayerLook;
  segs: RigSegments;
  /** qualidade alta: detalhes finos de rosto, músculos e mechas de cabelo */
  hi: boolean;
  portrait?: boolean;
  /** Paints eyes, brows and mouth on a match head. Portraits and cutscenes own
   * an animated face instead, so their download leaves this module out. */
  matchFace?: MatchFace | undefined;
  /** Optional bounded facial tessellation for narrative close-ups. */
  headSampling?: { columns: number; rows: number } | undefined;
  /** Staff actors reuse the athlete skeleton with full-length cloth trousers. */
  trousers?: boolean;
  staffStyle?: "jacket" | "polo" | undefined;
  /** materiais compartilhados do atleta (pele, camisa, calção, meião…) */
  mats: PlayerMaterials;
  /** cor de alto contraste para o número nas costas */
  jerseyInk: string;
  /** raio da mão (luva engrossa) */
  handR: number;
  /** material da mão: luva do goleiro ou pele */
  handMat: THREE.Material;
}

/** Continuous atlas wrap: front 0.25, back 0.75, one seam on the -x side.
 * U increases toward screen-right when either panel faces the camera. */
export function shirtPanelU(x: number, z: number): number {
  const u = 0.25 + Math.atan2(x, z) / (Math.PI * 2);
  return u - Math.floor(u);
}

/** Malhas de cada junta; rosto, mandíbula e quatro pálpebras ficam em grupos animados. */
export interface RigBody {
  hips: RigMesh[];
  spine: RigMesh[];
  chest: RigMesh[];
  neck: RigMesh[];
  head: RigMesh[];
  hair: RigMesh[];
  hairSecondary: RigMesh[];
  face: RigMesh[];
  eyes: RigMesh[];
  jaw: RigMesh[];
  eyelidUpperL: RigMesh[];
  eyelidLowerL: RigMesh[];
  eyelidUpperR: RigMesh[];
  eyelidLowerR: RigMesh[];
  armL: RigMesh[];
  armR: RigMesh[];
  foreL: RigMesh[];
  foreR: RigMesh[];
  handL: RigMesh[];
  handR: RigMesh[];
  handDetailL: RigMesh[];
  handDetailR: RigMesh[];
  thumbL: RigMesh[];
  thumbR: RigMesh[];
  legL: RigMesh[];
  legR: RigMesh[];
  kneeL: RigMesh[];
  kneeR: RigMesh[];
  ankleL: RigMesh[];
  ankleR: RigMesh[];
  bootDetailL: RigMesh[];
  bootDetailR: RigMesh[];
  /** lista plana, para dispose e contagem */
  all: RigMesh[];
}

const SIDES = [-1, 1] as const;

/**
 * A tubular garment edge reads as a stitched hem under studio light, yet it
 * stays inside the material/joint that already owns the cloth.  The torus is
 * authored in the XZ plane so it can follow an elliptical waist, sleeve or
 * leg opening without a separate draw call.
 */
function ellipticalGarmentRing(
  radiusX: number,
  radiusZ: number,
  tubeRadius: number,
  radial: number,
  tubular: number,
  shade = 0.5,
) {
  const safeRadius = Math.max(radiusX, 0.0001);
  const ring = new THREE.TorusGeometry(safeRadius, Math.max(tubeRadius, 0.0005), tubular, radial);
  ring.rotateX(Math.PI / 2);
  ring.scale(1, 1, radiusZ / safeRadius);
  // One point of the cloth: the folds of a whole garment, squeezed round a hem
  // two millimetres thick, turned it into a string of beads.
  const uv = ring.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, shade);
  return ring;
}

/** A sewn collar follows the jersey's actual upper rows, including its
 * elliptical shape and baked folds. The last strip turns over the open rim;
 * it never caps the neck or adds a material/draw to the existing trim slot.
 * `cut` gives how many heights it comes down at each column from the throat:
 * straight between whole columns, so a point stays a point. */
function fittedCollarBand(
  shirt: THREE.BufferGeometry,
  radial: number,
  height: number,
  spineOffset: number,
  cut: (fromThroat: number) => number,
  over: number,
) {
  const source = shirt.getAttribute("position");
  const seams = shirt.userData["surfaceSeams"] as readonly (readonly [number, number])[];
  const rows = seams.map(([first]) => first);
  const top = source.getY(rows[rows.length - 1]!);
  const position: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  // Enough strips for the cloth to lie on the slope of the shoulder.
  const levels = [0, 0.17, 0.34, 0.5, 0.67, 0.84, 1, 1];
  const rim = levels.length - 2;
  for (let ring = 0; ring < levels.length; ring++) {
    for (let column = 0; column <= radial; column++) {
      const fall = cut(Math.min(column, radial - column));
      const y = top - height * fall * (1 - levels[ring]!);
      let row = 0;
      while (row < rows.length - 2 && source.getY(rows[row + 1]!) < y) row++;
      const low = rows[row]!;
      const high = rows[row + 1]!;
      const t = THREE.MathUtils.clamp(
        (y - source.getY(low)) / Math.max(1e-6, source.getY(high) - source.getY(low)),
        0,
        1,
      );
      const x = THREE.MathUtils.lerp(source.getX(low + column), source.getX(high + column), t);
      const z = THREE.MathUtils.lerp(source.getZ(low + column), source.getZ(high + column), t);
      const radius = Math.max(1e-6, Math.hypot(x, z));
      const offset =
        ring > rim ? -0.0004 : 0.00065 + over + 0.0024 * THREE.MathUtils.clamp(fall - 1, 0, 1);
      position.push(
        x + (x / radius) * offset,
        y - spineOffset + (ring >= rim ? 0.0005 : 0),
        z + (z / radius) * offset,
      );
      uv.push(column / radial, ring / (levels.length - 1));
    }
  }
  for (let row = 0; row < levels.length - 1; row++) {
    for (let column = 0; column < radial; column++) {
      const a = row * (radial + 1) + column;
      const b = a + radial + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const band = new THREE.BufferGeometry();
  band.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  band.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  band.setIndex(indices);
  band.userData["surfaceSeams"] = levels.map((_, row) => [
    row * (radial + 1),
    row * (radial + 1) + radial,
  ]);
  refreshSurfaceNormals(band);
  return band;
}

/**
 * `footballShorts` owns an opening-leg attribute so the two hems deform with
 * their respective femurs.  Construction rings need the same attribute or
 * merging would either split the draw or make the inner hem follow the wrong
 * leg during a stride.
 */
function withOpeningLeg(geometry: THREE.BufferGeometry, side: -1 | 1) {
  geometry.setAttribute(
    "openingLeg",
    new THREE.Float32BufferAttribute(
      new Float32Array(geometry.getAttribute("position").count).fill(side),
      1,
    ),
  );
  return geometry;
}

/** A long sleeve is cut for the elbow to bend in. Skin tight at the joint and
 * full of forearm below it, the arm looked inflated. Both halves widen by the
 * same share at the joint, so their rings still meet. */
function easeElbow(sleeve: THREE.BufferGeometry, elbow: number, length: number) {
  const position = sleeve.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const away = (position.getY(i) - elbow) / length;
    const ease =
      1 +
      0.15 * Math.exp(-((away / (away > 0 ? 0.3 : 0.12)) ** 2)) -
      0.1 * Math.exp(-(((away + 0.26) / 0.13) ** 2));
    position.setX(i, position.getX(i) * ease);
    position.setZ(i, position.getZ(i) * ease);
  }
  refreshSurfaceNormals(sleeve);
  return sleeve;
}

/** Most players let the shirt hang; a stable minority tucks it in. */
export const wearsShirtLoose = (look: Pick<PlayerLook, "seed">) => (look.seed >>> 3) % 7 !== 0;

/** Constrói o corpo completo. Devolve malhas já mescladas por junta. */
/** The whole body, pausing between parts so a live match can build it in slices. */
export function* rigBodySteps(ctx: RigBodyContext): BuildSteps<RigBody> {
  const { P, look, segs, hi, mats, handR, handMat } = ctx;
  const portrait = ctx.portrait ?? true;
  const skin = mats.skin;
  const jersey = mats.jersey;
  const jerseyPlain = mats.jerseyPlain;
  const shorts = mats.shorts;
  const socks = mats.socks;
  const trim = mats.trim;
  const boot = mats.boot;
  const bootAccent = mats.bootAccent;
  const sole = mats.sole;
  const cast = true;
  const torsoBottom = -P.hipH * 0.12;
  const torsoHeight = P.spineLen + P.chestLen - torsoBottom;
  const shirtUv = (geometry: THREE.BufferGeometry, offset = 0) => {
    const positions = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(
        i,
        shirtPanelU(positions.getX(i), positions.getZ(i)),
        Math.max(0, Math.min(1, (positions.getY(i) + offset - torsoBottom) / torsoHeight)),
      );
    }
    return geometry;
  };

  /* ------------------------------------------------------------- tronco */

  const hips: RigPart[] = [
    rigPart(
      ctx.trousers
        ? footballShorts(P, segs.radial, { seat: true, legRows: 4 })
        : footballShorts(P, segs.radial, { rolledHem: true }),
      shorts,
      undefined,
      cast,
    ),
  ];
  if (!ctx.trousers) {
    // Bake a snug elastic waistband into the same hips mesh so the tucked
    // jersey meets the shorts flush without a floating gap or z-fighting.
    hips.push(
      rigPart(
        withOpeningLeg(
          ellipticalGarmentRing(
            P.hipW * 0.618,
            P.chestD * 0.87,
            Math.max(P.hipH * 0.026, 0.0022),
            Math.max(12, segs.radial),
            hi ? 5 : 4,
            // As far under the shirt as the top of the shorts.
            1,
          ),
          1,
        ),
        shorts,
        { position: [0, P.hipH * 0.495, 0] },
        cast,
      ),
    );
  }

  const spine: RigPart[] = [
    rigPart(
      shirtUv(
        clothSurface(
          tailoredJerseySurface(
            athleticTorsoSurface(
              anatomicalSection(
                [
                  // Hidden tucked tail stays safely inside the shorts rise; the
                  // waist ring right at y ≈ 0 meets the shorts waistband flush.
                  { y: -P.hipH * 0.12, width: P.hipW * 0.555, depth: P.chestD * 0.765 },
                  { y: P.hipH * 0.03, width: P.hipW * 0.606, depth: P.chestD * 0.854 },
                  {
                    y: P.spineLen * 0.4,
                    width: P.chestW * 0.85,
                    depth: P.chestD * 0.9,
                    centerDepth: P.chestD * 0.055,
                  },
                  {
                    y: P.spineLen * 1.06,
                    width: P.chestW * 0.925,
                    depth: P.chestD * 0.97,
                    centerDepth: -P.chestD * 0.035,
                  },
                  {
                    y: P.spineLen + P.chestLen * 0.4,
                    width: P.chestW * (look.bodyType === "strong" ? 1.055 : 1.021),
                    depth: P.chestD * 1.035,
                    centerDepth: -P.chestD * 0.025,
                  },
                  {
                    y: P.spineLen + P.chestLen * 0.73,
                    width: P.shoulderW * 0.525,
                    depth: P.chestD * 0.84,
                    centerDepth: -P.chestD * 0.046,
                  },
                  {
                    y: P.spineLen + P.chestLen * 0.87,
                    // Carry the clavicle towards the sleeve before turning
                    // into the neck. The former early taper left a visible
                    // hollow beside a separate rounded deltoid cap.
                    width: P.shoulderW * 0.435,
                    depth: P.chestD * 0.72,
                    centerDepth: -P.chestD * 0.024,
                  },
                  {
                    y: P.spineLen + P.chestLen * 0.96,
                    // Keep the contour below the opening outside the cervical
                    // base too; a depth based only on the chest made a groove
                    // through which the neck could pass in close portraits.
                    width: Math.max(P.shoulderW * 0.265, P.neckR * 1.4),
                    depth: Math.max(P.chestD * 0.54, P.neckR * 1.23),
                  },
                  { y: P.spineLen + P.chestLen, width: P.neckR * 1.39, depth: P.neckR * 1.21 },
                ],
                Math.max(12, segs.radial + (hi ? 8 : 4)),
                0.94,
                "bottom",
              ),
              P.chestW,
              torsoHeight,
              portrait,
            ),
            P.chestW,
          ),
          0.003,
        ),
      ),
      jersey,
      undefined,
      cast,
    ),
  ];
  // The shirt gets a tangible lower fold in every profile. Stitched seams of a
  // millimetre were tried: at any distance they broke up into dotted lines.
  spine.push(
    rigPart(
      shirtUv(
        ellipticalGarmentRing(
          P.hipW * 0.608,
          P.chestD * 0.858,
          Math.max(P.hipH * 0.017, 0.0016),
          Math.max(12, segs.radial),
          hi ? 5 : 4,
        ).translate(0, P.hipH * 0.032, 0),
      ),
      jersey,
      undefined,
      cast,
    ),
  );
  if (hi && (ctx.trousers || wearsShirtLoose(look))) {
    const hem = looseShirtHem(P, spine[0]!.geometry, hips[0]!.geometry, look.seed);
    const position = hem.getAttribute("position");
    const uv = hem.getAttribute("uv");
    // Below the printed panel the atlas is read back upwards, so stripes and
    // plain colours simply continue to the hem.
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        shirtPanelU(position.getX(i), position.getZ(i)),
        Math.abs((position.getY(i) - torsoBottom) / torsoHeight),
      );
    shadeUnderHem(hips[0]!.geometry, P.hipH);
    spine.push(rigPart(hem, jersey, undefined, cast));
  }

  const collarColumns = Math.max(12, segs.radial + (hi ? 8 : 4));
  // Two leaves fold away from the throat of a polo and end in points; a V has
  // its insert there.
  const leaf = Math.max(1, Math.round(collarColumns * 0.09));
  const flank = Math.round(collarColumns * 0.24);
  const collarCut = (column: number) =>
    look.collar === "polo"
      ? column < leaf
        ? 0.4 + (3 * column) / leaf
        : 1.7 + 1.7 * Math.max(0, (flank - column) / (flank - leaf))
      : look.collar === "v"
        ? 1 + 5 * Math.max(0, 1 - column / leaf) ** 1.5
        : 1;
  const collarBand = (cut: (column: number) => number, over = 0) =>
    fittedCollarBand(spine[0]!.geometry, collarColumns, P.neckR * 0.18, P.spineLen, cut, over);
  // gola
  const chest: RigPart[] = [rigPart(collarBand(collarCut), trim)];
  yield;
  if (ctx.staffStyle === "jacket") {
    // Lapels, the shirt between them and a tie: three more cuts of the collar,
    // each lying on the one before.
    const opening = (columns: number, depth: number) => (column: number) =>
      1 + ((depth * P.chestLen) / (P.neckR * 0.18)) * Math.max(0, 1 - column / columns);
    for (const [cloth, columns, depth, over] of [
      [mats.sole, leaf * 1.6, 0.86, 0.001],
      [trim, leaf, 0.7, 0.0035],
      [mats.sole, 1, 0.6, 0.006],
    ] as const)
      chest.push(rigPart(collarBand(opening(columns, depth), over), cloth));
    // One front lies over the other from the lapels to the hanging hem, and two
    // buttons hold them.
    const seat = P.hipH * 0.72;
    const edge = [spine[0]!, spine.at(-1)!].flatMap(({ geometry }, hem) => {
      const at = geometry.getAttribute("position");
      return Array.from({ length: at.count }, (_, i) =>
        new THREE.Vector3().fromBufferAttribute(at, i),
      ).filter(
        ({ x, y, z }) =>
          z > 0 &&
          Math.abs(x) < 0.003 &&
          (hem
            ? y < seat && y > 0.012 - P.hipH * 0.6
            : y >= seat && y < P.spineLen + P.chestLen * 0.14),
      );
    });
    edge.sort((a, b) => b.y - a.y).forEach((point) => point.setZ(point.z + 0.0015));
    const front = new THREE.CatmullRomCurve3(edge);
    spine.push(rigPart(new THREE.TubeGeometry(front, 40, 0.0024, 4), mats.sole));
    for (const t of [0.12, 0.5])
      spine.push(
        rigPart(
          new THREE.SphereGeometry(0.0095, 8, 5).scale(1, 1, 0.5).translate(0.018, 0, 0.003),
          mats.sole,
          { position: front.getPoint(t).toArray() },
        ),
      );
  }
  // A numeração já faz parte da textura do uniforme; um disco opaco aqui
  // cobria a camisa e aparecia como círculo branco em jogadores próximos.

  const neck: RigPart[] = [
    rigPart(
      neckSurface(
        anatomicalSection(
          [
            { y: -P.neckLen * 0.12, width: P.neckR * 1.3, depth: P.neckR * 1.12 },
            {
              y: P.neckLen * 0.16,
              width: P.neckR * 1.095,
              depth: P.neckR * 1.015,
              centerDepth: -P.neckR * 0.05,
            },
            {
              y: P.neckLen * 0.65,
              width: P.neckR * 0.955,
              depth: P.neckR * 0.95,
              centerDepth: -P.neckR * 0.17,
            },
            // The nape stands behind the throat: it carries the back of the skull.
            {
              y: P.neckLen * 1.25,
              width: P.neckR * 0.95,
              depth: P.neckR * 0.97,
              centerDepth: -P.neckR * 0.25,
            },
          ],
          segs.radial,
        ),
        P.neckR,
        P.neckLen,
      ),
      skin,
      undefined,
      cast,
    ),
  ];

  /* --------------------------------------------------------------- rosto */

  yield;
  const sculpt = yield* sculptedFaceSteps(P, look, mats, hi, portrait, ctx.headSampling);
  const { head, face, eyes, jaw, eyelidUpperL, eyelidLowerL, eyelidUpperR, eyelidLowerR } = sculpt;
  if (hi && !portrait && ctx.matchFace)
    yield* ctx.matchFace(
      head,
      P,
      look,
      skin,
      [...eyelidUpperL, ...eyelidLowerL, ...eyelidUpperR, ...eyelidLowerR],
      neck,
    );
  const hairParts = sculpt.hair;
  const hairSecondaryParts = sculpt.hairSecondary;

  /* --------------------------------------------------------- braços/pernas */

  const armL: RigPart[] = [];
  const armR: RigPart[] = [];
  const foreL: RigPart[] = [];
  const foreR: RigPart[] = [];
  const handL: RigPart[] = [];
  const handRig: RigPart[] = [];
  const handDetailL: RigPart[] = [];
  const handDetailR: RigPart[] = [];
  const thumbL: RigPart[] = [];
  const thumbR: RigPart[] = [];
  const legL: RigPart[] = [];
  const legR: RigPart[] = [];
  const kneeL: RigPart[] = [];
  const kneeR: RigPart[] = [];
  const ankleL: RigPart[] = [];
  const ankleR: RigPart[] = [];
  const bootDetailL: RigPart[] = [];
  const bootDetailR: RigPart[] = [];
  // A compression layer replaces the exposed lower-arm skin only when the
  // generated outfit asks for it.  It reuses the former skin owner, so the
  // thermal shirt is visible below a short sleeve without adding rig groups.
  const shortSleeveBase =
    look.sleeves === "short" && look.undershirt
      ? undershirtMaterial(look.undershirtColor, hi)
      : skin;

  for (const side of SIDES) {
    const isLeft = side === 1;
    const arm = isLeft ? armL : armR;
    const fore = isLeft ? foreL : foreR;
    const hand = isLeft ? handL : handRig;
    const handDetail = isLeft ? handDetailL : handDetailR;
    const thumb = isLeft ? thumbL : thumbR;
    const leg = isLeft ? legL : legR;
    const knee = isLeft ? kneeL : kneeR;
    const ankle = isLeft ? ankleL : ankleR;
    const bootDetail = isLeft ? bootDetailL : bootDetailR;
    const sleeveMat = look.sleeves === "long" ? jerseyPlain : shortSleeveBase;

    /* Muscle volumes taper into elbows and wrists rather than overlapping
       separate spheres. Cloth, tape and tattoos follow that same surface. */
    arm.push(
      rigPart(
        look.sleeves === "short"
          ? fittedLimbCover("upperArm", P.upperArm, P.armR, segs.radial, 0.44, 0, 1)
          : easeElbow(
              tailoredSleeve(P.upperArm, P.armR, segs.radial, side),
              -P.upperArm,
              P.foreArm,
            ),
        sleeveMat,
        undefined,
        cast,
      ),
    );
    const shortSleeve =
      look.sleeves === "short"
        ? clothSurface(shoulderSleeve(P.upperArm, P.armR, segs.radial, side), 0.001)
        : undefined;
    if (shortSleeve) arm.push(rigPart(shortSleeve, jerseyPlain, undefined, cast));
    if (look.sleeves === "short")
      arm.push(
        rigPart(
          ellipticalGarmentRing(
            P.armR * SLEEVE_CUFF[0],
            P.armR * SLEEVE_CUFF[1],
            Math.max(P.armR * 0.028, 0.0014),
            Math.max(10, segs.radial),
            hi ? 5 : 4,
          ),
          jerseyPlain,
          { position: [0, -P.upperArm * 0.478, 0] },
          cast,
        ),
      );
    if (look.captain && isLeft)
      arm.push(
        rigPart(
          wrappedBand(
            shortSleeve ?? arm[0]!.geometry,
            -P.upperArm * 0.38,
            0.042,
            P.armR * 0.05,
            segs.radial,
          ),
          armbandMaterial(hi),
        ),
      );
    yield;
    const forearm = anatomicalLimb(
      "forearm",
      P.foreArm,
      P.armR,
      segs.radial,
      false,
      undefined,
      side,
    );
    if (look.sleeves === "long") easeElbow(forearm, 0, P.foreArm);
    fore.push(rigPart(forearm, sleeveMat, undefined, cast));
    if (look.sleeves === "long")
      fore.push(
        rigPart(
          ellipticalGarmentRing(
            P.armR * 0.59,
            P.armR * 0.48,
            Math.max(P.armR * 0.02, 0.001),
            Math.max(8, segs.radial),
            hi ? 5 : 4,
          ),
          jerseyPlain,
          { position: [0, -P.foreArm * 0.91, 0] },
          cast,
        ),
      );
    const taped = (isLeft && look.wristTape === "left") || (!isLeft && look.wristTape === "right");
    if (taped)
      fore.push(
        rigPart(
          wrappedBand(forearm, -P.foreArm * 0.89, 0.032, P.armR * 0.05, segs.radial),
          tapeMaterial(hi),
        ),
      );
    const inked =
      look.sleeves !== "long" &&
      ((isLeft && look.tattoo === "foreL") || (!isLeft && look.tattoo === "foreR"));
    if (inked)
      fore.push(
        rigPart(
          forearmTattooSurface(P.foreArm, P.armR, segs.radial, side),
          tattooMaterial(look.seed + (isLeft ? 7 : 29), hi),
        ),
      );

    yield;
    /* A flattened palm, four separate fingers and an opposed thumb. */
    hand.push(
      rigPart(
        palmSurface(
          anatomicalSection(
            [
              // Taper the distal edge inside the finger roots. A flat, thick
              // cap casts a black strip across the knuckles in a relaxed pose.
              {
                y: -handR * 1.53,
                width: handR * 0.608,
                depth: handR * 0.065,
                centerDepth: handR * 0.02,
              },
              {
                y: -handR * 1.36,
                width: handR * 0.668,
                depth: handR * 0.19,
                centerDepth: handR * 0.014,
              },
              { y: -handR * 0.85, width: handR * 0.69, depth: handR * 0.325 },
              { y: -handR * 0.36, width: handR * 0.595, depth: handR * 0.37 },
              {
                y: -handR * 0.06,
                width: P.armR * (look.gloves ? 0.59 : 0.54),
                depth: P.armR * (look.gloves ? 0.47 : 0.42),
              },
              {
                y: handR * 0.08,
                width: P.armR * (look.gloves ? 0.6 : 0.55),
                depth: P.armR * (look.gloves ? 0.48 : 0.43),
              },
              ...(look.gloves
                ? [
                    { y: handR * 0.22, width: P.armR * 0.61, depth: P.armR * 0.49 },
                    { y: handR * 0.34, width: P.armR * 0.6, depth: P.armR * 0.48 },
                  ]
                : []),
            ],
            segs.radial,
            look.gloves ? 0.9 : 0.8,
            "bottom",
          ),
          handR,
          side,
          look.gloves ? undefined : { width: P.armR * 0.538, depth: P.armR * 0.42 },
        ),
        handMat,
        undefined,
        cast,
      ),
    );
    if (look.gloves) {
      // Latex backhand padding and the wrist closure share the glove draw.
      hand.push(
        rigPart(
          anatomicalSection(
            [
              {
                y: -handR * 1.28,
                width: handR * 0.55,
                depth: handR * 0.17,
                centerDepth: -handR * 0.25,
              },
              {
                y: -handR * 0.85,
                width: handR * 0.69,
                depth: handR * 0.22,
                centerDepth: -handR * 0.24,
              },
              {
                y: -handR * 0.4,
                width: handR * 0.52,
                depth: handR * 0.16,
                centerDepth: -handR * 0.24,
              },
            ],
            8,
          ),
          handMat,
        ),
      );
    }
    const thumbTransform = {
      position: [side * handR * 0.127, -handR * 0.32, handR * 0.119] as const,
      rotation: [-0.3, -side * 0.32, side * 0.45] as const,
    };
    // The old capsule made every thumb look like a smooth peg beside the
    // articulated fingers. Reuse the tapered phalanx and its normal detail;
    // it stays inside the existing thumb joint/material draw.
    thumb.push(
      rigPart(
        anatomicalFinger(handR * 0.195, handR * 0.82, portrait ? 4 : 2),
        handMat,
        thumbTransform,
        cast,
      ),
    );
    // The ball of the thumb. Without it the thumb was a peg set in the palm.
    if (hi)
      hand.push(
        rigPart(new THREE.SphereGeometry(handR, 10, 8), handMat, {
          position: [side * handR * 0.46, -handR * 0.47, handR * 0.13],
          rotation: [0, 0, side * 0.42],
          scale: [0.25, 0.47, 0.27],
        }),
      );
    if (hi && !look.gloves)
      thumb.push(
        rigPart(
          anatomicalNail(handR * 0.195, handR * 0.82, portrait ? 16 : 8),
          handMat,
          thumbTransform,
          cast,
        ),
      );
    for (const i of [0, 1, 2, 3] as const) {
      yield;
      const radius = handR * FINGER_RADII[i];
      const length = handR * FINGER_LENGTHS[i];
      const transform = {
        position: [fingerX(i, handR, side), -handR * FINGER_CENTERS_Y[i], handR * 0.02],
        rotation: [-0.055, 0, side * (i - 1.5) * 0.039],
      } as const;
      const addDigit = (geometry: THREE.BufferGeometry) => {
        // Carry the authored identity through the material merge; nails and
        // finger edges must follow their own digit, even past an X midpoint.
        const count = geometry.getAttribute("position").count;
        geometry.setAttribute(
          "fingerOwner",
          new THREE.Uint8BufferAttribute(new Uint8Array(count).fill(i), 1),
        );
        handDetail.push(rigPart(geometry, handMat, transform));
      };
      addDigit(anatomicalFinger(radius, length, portrait ? 4 : 2));
      if (hi && !look.gloves) addDigit(anatomicalNail(radius, length, portrait ? 16 : 8));
    }

    // Retain the hidden upper thigh. Cutting it at 43% left an open window
    // behind the cuff when viewed upward during a raised leg. Inset only the
    // covered socket so it stays inside the garment when the femur flexes.
    const thigh = ctx.trousers
      ? trouserLeg("thigh", P.thigh, P.legR, segs.radial)
      : footballThigh(P.thigh, P.legR, segs.radial, undefined, side);
    yield;
    leg.push(rigPart(thigh, ctx.trousers ? shorts : skin, undefined, cast));

    /* Socks follow the real calf and taper into the ankle, including the
       low/mid/high options. They do not add another capsule around the leg. */
    const sockTop = look.sockHeight === "low" ? 0.46 : look.sockHeight === "high" ? 0.14 : 0.26;
    yield;
    if (ctx.trousers)
      knee.push(rigPart(trouserLeg("calf", P.shin, P.legR, segs.radial), shorts, undefined, cast));
    else {
      const sock = fittedLimbCover(
        "calf",
        P.shin,
        P.legR,
        segs.radial,
        sockTop,
        0.0024,
        1.035,
        undefined,
        side,
      );
      knee.push(
        rigPart(
          anatomicalLimb("calf", P.shin, P.legR, segs.radial, false, undefined, side),
          skin,
          undefined,
          cast,
        ),
        rigPart(sock, socks, undefined, cast),
      );
      // The turned cuff is cut from the sock itself. As an ellipse of its own it
      // stood off the shin and sank into the muscle of the calf.
      const cuff = P.legR * 0.17;
      knee.push(
        rigPart(
          wrappedBand(
            sock,
            -P.shin * sockTop - cuff * 0.52,
            cuff,
            Math.max(P.legR * 0.05, 0.0034),
            segs.radial,
          ),
          socks,
        ),
      );
      if (look.sockTape)
        knee.push(
          rigPart(
            wrappedBand(sock, -P.shin * (sockTop + 0.06), 0.015, 0.0032, segs.radial),
            tapeMaterial(hi),
          ),
        );
    }

    yield;
    /* The boot is one sculpted last rather than three spheres and a box. */
    const upperPoint = (x: number, z: number, lift = P.footH * 0.017) =>
      new THREE.Vector3(x, footballBootUpperY(P.footLen, P.footH, x, z, side) + lift, z);
    ankle.push(
      rigPart(
        new THREE.SphereGeometry(P.legR * 0.45, segs.radial, 10),
        socks,
        { position: [0, P.footH * 0.06, 0], scale: [1, 0.62, 1.05] },
        cast,
      ),
      rigPart(
        footballBoot(P.footLen, P.footH, segs.radial, false, undefined, side),
        boot,
        undefined,
        cast,
      ),
      rigPart(footballBoot(P.footLen, P.footH, segs.radial, true), sole, undefined, cast),
    );
    if (hi) {
      // A snug knit ankle collar and a flat tongue make a boot of the last, in
      // draws the ankle already has.
      ankle.push(
        rigPart(
          ellipticalGarmentRing(
            P.legR * 0.435,
            P.legR * 0.505,
            Math.max(P.footH * 0.032, 0.002),
            Math.max(12, segs.radial),
            portrait ? 6 : 4,
          ),
          boot,
          { position: [0, P.footH * 0.04, 0] },
          cast,
        ),
      );
      ankle.push(rigPart(footballBootTongue(P.footLen, P.footH, side), boot, undefined, cast));
    }
    for (const bootSide of [-1, 1]) {
      const panel = new THREE.BufferGeometry();
      const positions: number[] = [],
        uv: number[] = [],
        index: number[] = [];
      for (let row = 0; row <= 4; row++) {
        const z = P.footLen * (-0.035 + row * 0.088);
        for (const edge of [-1, 1]) {
          const taper = Math.sin((row / 4) * Math.PI);
          const sweep = 0.42 + row * 0.034 - taper * 0.08;
          const x = P.footH * (bootSide * sweep + edge * (0.013 + taper * 0.065));
          const point = upperPoint(x, z, P.footH * 0.01);
          positions.push(point.x, point.y, point.z);
          uv.push((edge + 1) / 2, row / 4);
        }
        if (row < 4) {
          const a = row * 2;
          index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      panel.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      panel.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      panel.setIndex(index);
      panel.computeVertexNormals();
      ankle.push(rigPart(panel, bootAccent));
    }

    /*
      Cadarços entram na malha de acabamento da chuteira (mesmo material, mesma
      junta). Só as travas ficam no grupo de LOD: elas são as únicas peças que
      merecem desaparecer quando o pé está longe da câmera.
    */
    for (let i = 0; i < 5; i += 1) {
      const laceZ = P.footLen * (0.055 + i * 0.067);
      ankle.push(
        rigPart(
          new THREE.TubeGeometry(
            new THREE.CatmullRomCurve3([
              upperPoint(-P.footH * 0.25, laceZ - P.footLen * 0.022 * (i % 2 ? 1 : -1)),
              upperPoint(0, laceZ + P.footLen * 0.012, P.footH * 0.036),
              upperPoint(P.footH * 0.25, laceZ + P.footLen * 0.022 * (i % 2 ? 1 : -1)),
            ]),
            portrait ? 8 : 4,
            P.footH * 0.022,
            portrait ? 4 : 3,
            false,
          ),
          bootAccent,
        ),
      );
    }
    // A shallow toe-cap seam catches a different highlight from the lace row.
    // It uses the existing accent material and ankle owner, so the premium
    // close-up gains boot construction detail without another material or draw.
    ankle.push(
      rigPart(
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([
            upperPoint(-P.footH * 0.31, P.footLen * 0.39),
            upperPoint(0, P.footLen * 0.47),
            upperPoint(P.footH * 0.31, P.footLen * 0.39),
          ]),
          portrait ? 8 : 4,
          P.footH * 0.015,
          portrait ? 4 : 3,
          false,
        ),
        bootAccent,
      ),
    );
    for (const stud of footballBootStuds(P.footLen, P.footH, side)) {
      bootDetail.push(
        rigPart(
          new THREE.CylinderGeometry(stud.radius, stud.radius * 0.56, stud.height, 5),
          studMaterial(hi),
          { position: [stud.x, stud.y, stud.z] },
        ),
      );
    }
  }

  yield;
  /* ------------------------------------------------------------- merge */

  const merged = {
    hips: mergeRigParts(hips),
    spine: mergeRigParts(spine),
    chest: mergeRigParts(chest),
    neck: mergeRigParts(neck),
    head: mergeRigParts(head),
    // barba e cabelo estão na mesma junta rígida e usam o mesmo material:
    // uma malha só para os dois.
    hair: mergeRigParts(hairParts),
    hairSecondary: mergeRigParts(hairSecondaryParts),
    face: mergeRigParts(face),
    eyes: mergeRigParts(eyes),
    jaw: mergeRigParts(jaw),
    eyelidUpperL: mergeRigParts(eyelidUpperL),
    eyelidLowerL: mergeRigParts(eyelidLowerL),
    eyelidUpperR: mergeRigParts(eyelidUpperR),
    eyelidLowerR: mergeRigParts(eyelidLowerR),
    armL: mergeRigParts(armL),
    armR: mergeRigParts(armR),
    foreL: mergeRigParts(foreL),
    foreR: mergeRigParts(foreR),
    handL: mergeRigParts(handL),
    handR: mergeRigParts(handRig),
    handDetailL: mergeRigParts(handDetailL),
    handDetailR: mergeRigParts(handDetailR),
    thumbL: mergeRigParts(thumbL),
    thumbR: mergeRigParts(thumbR),
    legL: mergeRigParts(legL),
    legR: mergeRigParts(legR),
    kneeL: mergeRigParts(kneeL),
    kneeR: mergeRigParts(kneeR),
    ankleL: mergeRigParts(ankleL),
    ankleR: mergeRigParts(ankleR),
    bootDetailL: mergeRigParts(bootDetailL),
    bootDetailR: mergeRigParts(bootDetailR),
  };

  if (look.gloves) {
    for (const meshes of [merged.handL, merged.handR])
      for (const mesh of meshes) {
        if (mesh.material !== mats.glove) continue;
        const positions = mesh.geometry.getAttribute("position");
        const colors = mesh.geometry.getAttribute("color");
        if (!colors) continue;
        for (let i = 0; i < positions.count; i++) {
          const y = positions.getY(i) / handR;
          const closure =
            THREE.MathUtils.smoothstep(y, -0.06, 0.015) *
            (1 - THREE.MathUtils.smoothstep(y, 0.22, 0.32));
          const value = 1 - closure * 0.48;
          colors.setXYZ(i, value, value, value);
        }
      }
  }
  const all: RigMesh[] = [];
  for (const meshes of Object.values(merged)) all.push(...meshes);
  return { ...merged, all };
}

export function buildRigBody(ctx: RigBodyContext): RigBody {
  return finishBuild(rigBodySteps(ctx));
}

/** Malhas visíveis no LOD 0 (todas) — usado no teste de orçamento. */
export function countRigBody(body: RigBody): number {
  return body.all.length;
}
