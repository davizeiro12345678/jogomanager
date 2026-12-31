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
  wrappedBand,
  anatomicalSection,
  neckSurface,
  palePalm,
  palmSurface,
  athleticTorsoSurface,
  tailoredJerseySurface,
  clothSurface,
  fittedLimbCover,
  footballThigh,
  trouserLeg,
  forearmTattooSurface,
  footballBoot,
  bootStrip,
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

/** The same angle for a vertex `turn` of the way round a section that starts at the
 * throat. The atlas repeats, so the last quarter runs past one: wrapped back to zero
 * it squeezed the whole print into the one column of cloth under the right arm. */
const sectionPanelU = (x: number, z: number, turn: number) => {
  const u = shirtPanelU(x, z);
  return turn > 0.7 && u < 0.5 ? u + 1 : u;
};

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
 * elliptical shape and baked folds. The last strips turn over the open rim and
 * line it down to the neck, wherever the head looks: without a lining the back
 * of the collar was a wire with daylight behind it. It never caps the neck or
 * adds a material/draw to the existing trim slot.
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
  const levels = [0, 0.2, 0.4, 0.6, 0.8, 1, 1, -0.2];
  const rim = 5;
  for (let ring = 0; ring < levels.length; ring++) {
    for (let column = 0; column <= radial; column++) {
      const fall = cut(Math.min(column, radial - column));
      const lining = ring - rim;
      const y = lining > 1 ? top - height * 0.8 : top - height * fall * (1 - levels[ring]!);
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
        lining > 1
          ? over - radius * 0.28
          : lining > 0
            ? over - 0.0022
            : 0.00065 + over + 0.0024 * THREE.MathUtils.clamp(fall - 1, 0, 1);
      position.push(
        x + (x / radius) * offset,
        y - spineOffset + (ring >= rim ? 0.0005 : 0),
        z + (z / radius) * offset,
      );
      uv.push(column / radial, ring / rim);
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
        sectionPanelU(positions.getX(i), positions.getZ(i), uv.getX(i)),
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
                  { y: P.spineLen + P.chestLen, width: P.neckR * 1.38, depth: P.neckR * 1.21 },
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
        sectionPanelU(position.getX(i), position.getZ(i), uv.getX(i)),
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
        : 0.9 + 2.5 * Math.max(0, (flank - column) / (flank - leaf)) ** 1.6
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
            // Deep in the shirt: a bowed head lifts the back of this rim, and at
            // the height of the collar it opened a hole behind the nape.
            { y: -P.neckLen * 0.34, width: P.neckR * 1.34, depth: P.neckR * 1.1 },
            {
              y: P.neckLen * 0.16,
              width: P.neckR * 1.09,
              depth: P.neckR * 1,
              centerDepth: -P.neckR * 0.05,
            },
            {
              y: P.neckLen * 0.65,
              width: P.neckR * 0.94,
              depth: P.neckR * 0.95,
              centerDepth: -P.neckR * 0.19,
            },
            // The nape stands behind the throat: it carries the back of the skull.
            {
              y: P.neckLen * 1.25,
              width: P.neckR * 0.8,
              depth: P.neckR * 0.8,
              centerDepth: -P.neckR * 0.2,
            },
          ],
          segs.radial,
        ),
        P.neckR,
        P.neckLen,
        true,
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
          ? fittedLimbCover(
              "upperArm",
              P.upperArm,
              P.armR,
              segs.radial,
              0.44,
              0,
              1,
              undefined,
              side,
            )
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
    // The ribbed cuff is cut from the sleeve it finishes. As a ring of its own it
    // went in and out of every fold.
    if (shortSleeve)
      arm.push(
        rigPart(
          wrappedBand(shortSleeve, -P.upperArm * 0.5 + 0.0093, 0.018, 0.0016, segs.radial),
          trim,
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
      fore.push(rigPart(wrappedBand(forearm, -P.foreArm * 0.9, 0.03, 0.0014, segs.radial), trim));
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
    // Palms carry little pigment: on dark skin they are far paler than the back.
    const tone = new THREE.Color(look.skin);
    const pale = look.gloves
      ? 0
      : 1.1 *
        (1 - THREE.MathUtils.smoothstep(tone.r * 0.3 + tone.g * 0.6 + tone.b * 0.1, 0.03, 0.3));
    hand.push(
      rigPart(
        palePalm(
          palmSurface(
            anatomicalSection(
              [
                // The web between the fingers ends the palm inside their roots.
                {
                  y: -handR * 1.56,
                  width: handR * 0.55,
                  depth: handR * 0.04,
                  centerDepth: handR * 0.075,
                },
                {
                  y: -handR * 1.28,
                  width: handR * 0.64,
                  depth: handR * 0.145,
                  centerDepth: handR * 0.035,
                },
                { y: -handR * 0.95, width: handR * 0.66, depth: handR * 0.22 },
                { y: -handR * 0.4, width: handR * 0.56, depth: handR * 0.27 },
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
              look.gloves ? 0.9 : 0.7,
              "bottom",
              4,
            ),
            handR,
            side,
            look.gloves ? undefined : { width: P.armR * 0.538, depth: P.armR * 0.42 },
          ),
          pale,
          handR,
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
                y: -handR * 1.4,
                width: handR * 0.4,
                depth: handR * 0.04,
                centerDepth: -handR * 0.2,
              },
              {
                y: -handR * 1.26,
                width: handR * 0.6,
                depth: handR * 0.13,
                centerDepth: -handR * 0.18,
              },
              {
                y: -handR * 0.7,
                width: handR * 0.58,
                depth: handR * 0.15,
                centerDepth: -handR * 0.19,
              },
              {
                y: -handR * 0.25,
                width: handR * 0.34,
                depth: handR * 0.05,
                centerDepth: -handR * 0.19,
              },
            ],
            12,
            0.7,
            true,
            3,
          ),
          handMat,
        ),
      );
    }
    const thumbTransform = {
      position: [side * handR * 0.15, -handR * 0.54, handR * 0.13] as const,
      rotation: [-0.02, -side * 0.75, side * 0.42] as const,
    };
    // The old capsule made every thumb look like a smooth peg beside the
    // articulated fingers. Reuse the tapered phalanx and its normal detail;
    // it stays inside the existing thumb joint/material draw.
    thumb.push(
      rigPart(
        palePalm(anatomicalFinger(handR * 0.172, handR * 0.92, portrait ? 3 : 2), pale),
        handMat,
        thumbTransform,
        cast,
      ),
    );
    if (hi && !look.gloves)
      thumb.push(
        rigPart(
          anatomicalNail(handR * 0.172, handR * 0.92, portrait ? 16 : 8),
          handMat,
          thumbTransform,
          cast,
        ),
      );
    for (const i of [0, 1, 2, 3] as const) {
      yield;
      const radius = handR * FINGER_RADII[i] * (look.gloves ? 1.15 : 1);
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
      addDigit(palePalm(anatomicalFinger(radius, length, portrait ? 3 : 2), pale));
      if (hi && !look.gloves) addDigit(anatomicalNail(radius, length, portrait ? 12 : 8));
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
      // The guard under the knit: a plate with edges, not one more muscle.
      const knitted = sock.getAttribute("position");
      for (let i = 0; i < knitted.count; i++) {
        const u = -knitted.getY(i) / P.shin;
        const angle = Math.abs(Math.atan2(knitted.getX(i), knitted.getZ(i)));
        const plate =
          (1 - THREE.MathUtils.smoothstep(angle, 0.62, 0.95)) *
          THREE.MathUtils.smoothstep(u, sockTop + 0.09, sockTop + 0.14) *
          (1 - THREE.MathUtils.smoothstep(u, 0.7, 0.78));
        knitted.setX(i, knitted.getX(i) * (1 + 0.075 * plate));
        knitted.setZ(i, knitted.getZ(i) * (1 + 0.075 * plate));
      }
      refreshSurfaceNormals(sock);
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
      const turned = wrappedBand(
        sock,
        -P.shin * sockTop - cuff * 0.52,
        cuff,
        Math.max(P.legR * 0.05, 0.0034),
        segs.radial,
      );
      // Plain knit: the bands of the kit belong to the sock below it.
      const fold = turned.getAttribute("uv");
      for (let i = 0; i < fold.count; i++) fold.setY(i, 0.5);
      // Casting like the sock keeps the two in one mesh.
      knee.push(rigPart(turned, socks, undefined, cast));
      if (look.sockTape)
        knee.push(
          rigPart(
            wrappedBand(sock, -P.shin * (sockTop + 0.06), 0.015, 0.0032, segs.radial),
            tapeMaterial(hi),
          ),
        );
    }

    yield;
    /* The boot is one sculpted last. Everything sewn on it is a strip that
       follows its surface, in the draws the ankle already has. */
    ankle.push(
      rigPart(
        new THREE.SphereGeometry(P.legR * 0.45, segs.radial, 10),
        socks,
        { position: [0, P.footH * 0.06, 0], scale: [0.86, 0.62, 1.05] },
        cast,
      ),
      rigPart(
        footballBoot(
          P.footLen,
          P.footH,
          segs.radial,
          false,
          undefined,
          side,
          hi ? false : undefined,
        ),
        boot,
        undefined,
        cast,
      ),
      rigPart(
        footballBoot(P.footLen, P.footH, segs.radial, true, undefined, side),
        sole,
        undefined,
        cast,
      ),
    );
    const strip = (
      material: THREE.Material,
      steps: number,
      lift: number,
      path: (v: number) => readonly [number, number, number],
      tone?: number,
    ) =>
      ankle.push(
        rigPart(
          bootStrip(P.footLen, P.footH, side, portrait ? steps + 4 : steps, lift, path, tone),
          material,
          undefined,
          material === boot,
        ),
      );
    if (hi)
      ankle.push(
        rigPart(footballBootTongue(P.footLen, P.footH, side), boot, undefined, cast),
        rigPart(
          footballBoot(P.footLen, P.footH, segs.radial, false, undefined, side, true),
          bootAccent,
        ),
      );
    // Raised ribs over the instep, printed a tone darker: they grip the ball.
    for (let i = 0; i < 6; i++)
      strip(
        boot,
        6,
        0.022,
        (v) => [
          1.9 + i * 0.42 + Math.abs(v - 0.5) * 1.1,
          (v - 0.5) * (1.5 + i * 0.1) - 0.12,
          0.014 + 0.032 * Math.sin(v * Math.PI),
        ],
        0.5,
      );
    for (const flank of [-1, 1]) {
      // A short lacing rail, and a blade that runs beside the heel panel.
      strip(boot, 5, 0.026, (v) => [5 + v * 2.7, flank * (0.36 + v * 0.1), 0.045]);
      strip(bootAccent, 6, 0.012, (v) => [
        6.75 - v * 0.55,
        flank * (0.72 + v * 1.75),
        0.02 + Math.sin(v * 2.6) * 0.06,
      ]);
      // The bow: one small loop to each side.
      strip(bootAccent, 6, 0.06, (v) => [
        7.35 - Math.sin(v * Math.PI * 2) * 0.24,
        flank * (0.05 + Math.sin(v * Math.PI) * 0.46),
        0.022,
      ]);
      for (let i = 0; i < 4; i++)
        strip(bootAccent, 4, 0.045 + flank * 0.007, (v) => [
          5.25 + i * 0.5 + v * 0.42,
          flank * (v - 0.5) * 0.76,
          0.025,
        ]);
    }
    // The pull tab that stands up the heel.
    strip(boot, 4, 0.02, (v) => [9.9 + v * 2.1, Math.PI, 0.1 - v * 0.02]);
    for (const stud of footballBootStuds(P.footLen, P.footH, side))
      for (const row of [0, 0.07])
        bootDetail.push(
          rigPart(
            new THREE.CylinderGeometry(stud.radius, stud.radius * 0.6, stud.height, 5),
            studMaterial(hi),
            { position: [stud.x, stud.y, stud.z - Math.sign(stud.z + 0.03) * row * P.footLen] },
          ),
        );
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
