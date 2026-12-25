// ============================================================================
//  rig-skin.ts
//  Corpo do atleta em SkinnedMesh: um desenho por grupo de material.
//
//  A malha mesclada por junta (`rig-body.ts`) já tinha resolvido o desperdício
//  dentro de cada articulação, mas o piso é estrutural: 22 juntas animadas ×
//  materiais distintos não cabem em poucos desenhos. Com 54 desenhos por
//  atleta, o perfil Alto (260 desenhos) pagava 3–4 heróis.
//
//  A saída é a mesma geometria, rendida como SkinnedMesh: cada junta vira um
//  osso (`THREE.Bone`) com o MESMO pivô e a MESMA hierarquia dos grupos que a
//  animação já escreve, e as peças são agrupadas por (material, nível de LOD).
//  Um atleta sai de 54 desenhos para ~19 — seis heróis cabem no orçamento.
//
//  A pose de bind é idêntica à da malha mesclada: os vértices continuam
//  autorados no espaço local de cada junta, então `skeleton` na pose de
//  repouso é a identidade e a silhueta não muda em nada.
//
//  Função pura: não cria contexto WebGL e pode ser testada em Node.
// ============================================================================

import { bodyJoints } from "./athlete-capsules";
import { AthleteSkeleton } from "./athlete-body-light";
import * as THREE from "three";
import { mergeRigSurfaces } from "./rig-geometry";

import { finishBuild, type BuildSteps } from "./build-steps";
import { buildRigBody, rigBodySteps, type RigBody, type RigBodyContext } from "./rig-body";
import { handBoneSpecs, FINGER_LENGTHS, type HandJoint } from "./player-hands";
import { CORRECTIVE_DRIVERS, type CorrectiveJoint, type TwistJoint } from "./rig-correctives";
import type { PlayerMaterials } from "./player-materials";
import type { Proportions } from "./player-model";
import { FACE } from "./player-morphology";
import { eyelidPivot } from "./player-sculpt";
import { retainSharedDetailMaterials } from "./rig-materials";

/** Junta animada → osso. Os nomes batem com os refs de `PlayerRig`. */
export type RigJoint =
  | HandJoint
  | CorrectiveJoint
  | TwistJoint
  | "hips"
  | "spine"
  | "chest"
  | "neck"
  | "face"
  | "hairMotion"
  | "eyes"
  | "jaw"
  | "browL"
  | "browR"
  | "eyelidUpperL"
  | "eyelidLowerL"
  | "eyelidUpperR"
  | "eyelidLowerR"
  | "clavL"
  | "armL"
  | "foreL"
  | "handL"
  | "handDetailL"
  | "clavR"
  | "armR"
  | "foreR"
  | "handR"
  | "handDetailR"
  | "legL"
  | "kneeL"
  | "ankleL"
  | "bootDetailL"
  | "legR"
  | "kneeR"
  | "ankleR"
  | "bootDetailR";

/**
 * Nível de LOD do grupo de desenho. `near` some a partir do LOD 1 (rosto,
 * dedos) e `boot` a partir do LOD 2 (travas) — a mesma política da malha
 * mesclada, agora aplicada a grupos de material em vez de malhas.
 */
export type RigSkinLod = "core" | "near" | "boot";

export interface RigSkinGroup {
  material: THREE.Material;
  /** Stable semantic slot avoids rebuilding geometry for material-only updates. */
  materialKey?: keyof PlayerMaterials;
  geometry: THREE.BufferGeometry;
  lod: RigSkinLod;
  castShadow: boolean;
  /** índice do osso dono da geometria (diagnóstico) */
  bone: number;
}

export interface RigSkin {
  /** osso raiz (quadril); filho do grupo que posiciona o atleta */
  root: THREE.Bone;
  /**
   * Matriz de bind: a matriz de mundo do atleta no momento em que o esqueleto
   * foi montado. O three.js só mantém `bindMatrixInverse` em sincronia a cada
   * quadro, então `bindMatrix` precisa ser aplicado à mão em cada malha — sem
   * isso o atleta apareceria deslocado pelo resto da translação do grupo raiz.
   */
  bindMatrix: THREE.Matrix4;
  bones: THREE.Bone[];
  skeleton: THREE.Skeleton;
  groups: RigSkinGroup[];
  all: RigSkinGroup[];
  /** junta → osso, para o componente ligar os refs de animação */
  boneOf: Record<RigJoint, THREE.Bone>;
  /** libera geometrias (materiais são compartilhados) */
  dispose(): void;
}

/** Rebinds cached material variants while preserving skin geometry and skeleton. */
export function rebindRigSkinMaterials(
  skin: RigSkin,
  meshes: readonly THREE.SkinnedMesh[],
  mats: PlayerMaterials,
): void {
  skin.groups.forEach((group, index) => {
    const material = group.materialKey ? mats[group.materialKey] : group.material;
    group.material = material;
    const mesh = meshes[index];
    if (mesh) mesh.material = material;
  });
}

interface JointSpec {
  joint: RigJoint;
  parent: RigJoint | null;
  /** deslocamento local, igual ao `position` do grupo no JSX */
  offset: readonly [number, number, number];
}

/** Hierarquia de juntas — precisa espelhar `PlayerRig.tsx` ponto a ponto. */
function jointSpecs(P: Proportions, handRadius: number, seed: number): JointSpec[] {
  const eyelidUpperL = eyelidPivot(P, 1, seed, true);
  const eyelidLowerL = eyelidPivot(P, 1, seed, false);
  const eyelidUpperR = eyelidPivot(P, -1, seed, true);
  const eyelidLowerR = eyelidPivot(P, -1, seed, false);
  const specs: JointSpec[] = [
    { joint: "hips", parent: null, offset: [0, P.hipY, 0] },
    { joint: "spine", parent: "hips", offset: [0, P.hipH * 0.5, 0] },
    { joint: "chest", parent: "spine", offset: [0, P.spineLen, 0] },
    { joint: "neck", parent: "chest", offset: [0, P.chestLen, 0] },
    // O crânio encaixa dentro do trapézio e da base cervical. O antigo pivô
    // deixava uma faixa de céu entre a gola e o queixo no retrato frontal.
    { joint: "face", parent: "neck", offset: [0, P.neckLen + P.headR * 0.66, 0] },
    { joint: "hairMotion", parent: "face", offset: [0, 0, 0] },
    // olhos: mesmo pivô do rosto; a animação só translada (movimento
    // conjugado — os dois olhos sempre juntos, como no olho real)
    { joint: "eyes", parent: "face", offset: [0, 0, 0] },
    { joint: "jaw", parent: "face", offset: [0, -P.headR * 0.18, -P.headD * 0.26] },
    {
      joint: "browL",
      parent: "face",
      offset: [P.headW * 0.36, P.headR * FACE.brow, P.headD * 0.86],
    },
    {
      joint: "browR",
      parent: "face",
      offset: [-P.headW * 0.36, P.headR * FACE.brow, P.headD * 0.86],
    },
    {
      joint: "eyelidUpperL",
      parent: "face",
      offset: [eyelidUpperL.x, eyelidUpperL.y, eyelidUpperL.z],
    },
    {
      joint: "eyelidLowerL",
      parent: "face",
      offset: [eyelidLowerL.x, eyelidLowerL.y, eyelidLowerL.z],
    },
    {
      joint: "eyelidUpperR",
      parent: "face",
      offset: [eyelidUpperR.x, eyelidUpperR.y, eyelidUpperR.z],
    },
    {
      joint: "eyelidLowerR",
      parent: "face",
      offset: [eyelidLowerR.x, eyelidLowerR.y, eyelidLowerR.z],
    },
    { joint: "clavL", parent: "chest", offset: [P.shoulderW * 0.12, P.chestLen * 0.84, 0] },
    { joint: "armL", parent: "clavL", offset: [P.shoulderW * 0.4, 0, 0] },
    { joint: "foreL", parent: "armL", offset: [0, -P.upperArm, 0] },
    { joint: "forearmTwistL", parent: "foreL", offset: [0, 0, 0] },
    { joint: "handL", parent: "foreL", offset: [0, -P.foreArm, 0] },
    { joint: "handDetailL", parent: "handL", offset: [0, 0, 0] },
    { joint: "clavR", parent: "chest", offset: [-P.shoulderW * 0.12, P.chestLen * 0.84, 0] },
    { joint: "armR", parent: "clavR", offset: [-P.shoulderW * 0.4, 0, 0] },
    { joint: "foreR", parent: "armR", offset: [0, -P.upperArm, 0] },
    { joint: "forearmTwistR", parent: "foreR", offset: [0, 0, 0] },
    { joint: "handR", parent: "foreR", offset: [0, -P.foreArm, 0] },
    { joint: "handDetailR", parent: "handR", offset: [0, 0, 0] },
    ...handBoneSpecs(handRadius),
    { joint: "legL", parent: "hips", offset: [P.hipW * 0.36, -P.hipH * 0.4, 0] },
    { joint: "kneeL", parent: "legL", offset: [0, -P.thigh, 0] },
    { joint: "ankleL", parent: "kneeL", offset: [0, -P.shin, 0] },
    { joint: "bootDetailL", parent: "ankleL", offset: [0, 0, 0] },
    { joint: "legR", parent: "hips", offset: [-P.hipW * 0.36, -P.hipH * 0.4, 0] },
    { joint: "kneeR", parent: "legR", offset: [0, -P.thigh, 0] },
    { joint: "ankleR", parent: "kneeR", offset: [0, -P.shin, 0] },
    { joint: "bootDetailR", parent: "ankleR", offset: [0, 0, 0] },
  ];
  for (const { joint, driver } of CORRECTIVE_DRIVERS) {
    const source = specs.find((spec) => spec.joint === driver)!;
    specs.push({ joint, parent: source.parent, offset: source.offset });
  }
  return specs;
}

/** Junta dona de cada grupo de malha. Crânio e cabelo ficam no pivô facial. */
export const MESH_OWNER: Record<Exclude<keyof RigBody, "all">, RigJoint> = {
  hips: "hips",
  spine: "spine",
  chest: "chest",
  neck: "neck",
  head: "face",
  hair: "face",
  hairSecondary: "hairMotion",
  face: "face",
  eyes: "eyes",
  jaw: "jaw",
  eyelidUpperL: "eyelidUpperL",
  eyelidLowerL: "eyelidLowerL",
  eyelidUpperR: "eyelidUpperR",
  eyelidLowerR: "eyelidLowerR",
  armL: "armL",
  armR: "armR",
  foreL: "foreL",
  foreR: "foreR",
  handL: "handL",
  handR: "handR",
  handDetailL: "handDetailL",
  handDetailR: "handDetailR",
  thumbL: "thumbL",
  thumbR: "thumbR",
  legL: "legL",
  legR: "legR",
  kneeL: "kneeL",
  kneeR: "kneeR",
  ankleL: "ankleL",
  ankleR: "ankleR",
  bootDetailL: "bootDetailL",
  bootDetailR: "bootDetailR",
};

const MESH_LOD: Record<Exclude<keyof RigBody, "all">, RigSkinLod> = {
  hips: "core",
  spine: "core",
  chest: "core",
  neck: "core",
  head: "core",
  hair: "core",
  hairSecondary: "near",
  face: "near",
  eyes: "near",
  jaw: "near",
  eyelidUpperL: "near",
  eyelidLowerL: "near",
  eyelidUpperR: "near",
  eyelidLowerR: "near",
  armL: "core",
  armR: "core",
  foreL: "core",
  foreR: "core",
  handL: "core",
  handR: "core",
  handDetailL: "near",
  handDetailR: "near",
  thumbL: "near",
  thumbR: "near",
  legL: "core",
  legR: "core",
  kneeL: "core",
  kneeR: "core",
  ankleL: "core",
  ankleR: "core",
  bootDetailL: "boot",
  bootDetailR: "boot",
};

/** Margem da esfera de culling: a pose animada sai da pose de bind. */
const CULL_MARGIN = 0.6;

/**
 * Constrói o corpo em SkinnedMesh.
 *
 * @param ctx        mesmo contexto de `buildRigBody`
 * @param rootOffset posição do atleta no mundo (o grupo raiz da cena)
 */
/** Body, skeleton and skinned surfaces, pausable between parts. */
export function* rigSkinSteps(
  ctx: RigBodyContext,
  rootOffset: readonly [number, number, number],
  options?: { mergeLods?: boolean },
  buildBody: (ctx: RigBodyContext) => BuildSteps<RigBody> = rigBodySteps,
): BuildSteps<RigSkin> {
  const body = yield* buildBody(ctx);
  yield;
  const specs = jointSpecs(ctx.P, ctx.handR, ctx.look.seed);

  /* ------------------------------------------------------------- ossos */

  const bones: THREE.Bone[] = [];
  const boneOf = {} as Record<RigJoint, THREE.Bone>;
  const indexOf = {} as Record<RigJoint, number>;
  for (const spec of specs) {
    const bone = new THREE.Bone();
    bone.name = spec.joint;
    bone.position.fromArray(spec.offset);
    bone.updateMatrix();
    indexOf[spec.joint] = bones.length;
    bones.push(bone);
    boneOf[spec.joint] = bone;
    if (spec.parent) boneOf[spec.parent].add(bone);
  }

  /* ------------------------------------------------- pose de bind */

  // A raiz da cena translada o atleta; os ossos e as malhas são filhos dela,
  // então a matriz de bind é exatamente essa translação.
  const bindMatrix = new THREE.Matrix4().makeTranslation(...rootOffset);
  const boneInverses: THREE.Matrix4[] = [];
  const localRest = new Map<RigJoint, THREE.Matrix4>();
  // jointSpecs lists each parent before its children. Accumulate it once,
  // rather than walking/searching the same hierarchy twice for every bone.
  for (const spec of specs) {
    const matrix = spec.parent ? localRest.get(spec.parent)!.clone() : new THREE.Matrix4();
    matrix.multiply(boneOf[spec.joint].matrix);
    localRest.set(spec.joint, matrix);
    boneInverses.push(new THREE.Matrix4().multiplyMatrices(bindMatrix, matrix).invert());
  }
  const skeleton = new AthleteSkeleton(bones, boneInverses, bodyJoints(boneOf), ctx.P);

  const buckets = new Map<
    string,
    {
      material: THREE.Material;
      materialKey?: keyof PlayerMaterials;
      lod: RigSkinLod;
      geometries: THREE.BufferGeometry[];
      bone: number;
      castShadow: boolean;
    }
  >();
  const materialKeys = new Map<THREE.Material, keyof PlayerMaterials>();
  for (const key of Object.keys(ctx.mats) as (keyof PlayerMaterials)[]) {
    materialKeys.set(ctx.mats[key], key);
  }
  // This body is private to the skin construction. Its merged geometries own
  // their buffers, so a surface used once can move straight into the skinned
  // buckets instead of copying every vertex before disposing the original.
  // Keep cloning aliases: separate joints must never mutate the same surface.
  const bodyReferences = new Map<THREE.BufferGeometry, number>();
  for (const mesh of body.all)
    bodyReferences.set(mesh.geometry, (bodyReferences.get(mesh.geometry) ?? 0) + 1);
  const transferred = new Set<THREE.BufferGeometry>();
  for (const [key, owner] of Object.entries(MESH_OWNER) as [
    Exclude<keyof RigBody, "all">,
    RigJoint,
  ][]) {
    const meshes = body[key];
    // Cinematic actors retain every surface at a fixed detail level, so the
    // same material can share a draw across face, body and boot groups.
    const lod = options?.mergeLods ? "core" : MESH_LOD[key];
    const boneIndex = indexOf[owner];
    const rest = localRest.get(owner)!;
    yield;
    for (const mesh of meshes) {
      const geometry =
        bodyReferences.get(mesh.geometry) === 1 ? mesh.geometry : mesh.geometry.clone();
      if (geometry === mesh.geometry) transferred.add(geometry);
      // rigPart already normalizes pigment; the consumed geometry is exclusive.
      // Officials wear no gloves and share one dark material for shorts, socks,
      // boots and hair: painting the grip there turned their whole front white.
      if (ctx.look.gloves && mesh.material === ctx.mats.glove) {
        // Latex grip palm, embossed punch-zone backhand and dark wrap-around
        // wrist strap share one material with baked anatomical albedo contrast.
        const positions = geometry.getAttribute("position");
        const color = new Float32Array(positions.count * 3);
        const base = (ctx.mats.glove as THREE.MeshStandardMaterial).color;
        const latex = new THREE.Color("#ecebe4");
        for (let i = 0; i < positions.count; i++) {
          const y = positions.getY(i);
          const z = positions.getZ(i);
          const palm = THREE.MathUtils.smoothstep(z, 0, ctx.handR * 0.18);
          const cuff = /hand[LR]/.test(key)
            ? THREE.MathUtils.smoothstep(y, -ctx.handR * 0.02, ctx.handR * 0.18)
            : 0;
          const punchRibs =
            (1 - palm) *
            (1 - cuff) *
            // Keep the flat panel between embossed ribs in the original club colour.
            Math.max(0, Math.sin((y / Math.max(0.01, ctx.handR)) * Math.PI * 5.5)) *
            0.12;
          const shade = (1 - cuff * 0.72) * (1 - punchRibs);
          color[i * 3] = THREE.MathUtils.lerp(1, latex.r / Math.max(0.002, base.r), palm) * shade;
          color[i * 3 + 1] =
            THREE.MathUtils.lerp(1, latex.g / Math.max(0.002, base.g), palm) *
            shade *
            (1 + cuff * 0.05);
          color[i * 3 + 2] =
            THREE.MathUtils.lerp(1, latex.b / Math.max(0.002, base.b), palm) *
            shade *
            (1 + cuff * 0.12);
        }
        geometry.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
      }
      addSkinning(geometry, owner, indexOf, ctx, key);
      geometry.applyMatrix4(rest);
      const materialKey = materialKeys.get(mesh.material);
      const bucketKey = (materialKey ?? mesh.material.uuid) + "|" + lod;
      const bucket = buckets.get(bucketKey);
      if (bucket) {
        bucket.geometries.push(geometry);
      } else {
        buckets.set(bucketKey, {
          material: mesh.material,
          ...(materialKey !== undefined ? { materialKey } : {}),
          lod,
          geometries: [geometry],
          bone: boneIndex,
          castShadow: mesh.castShadow,
        });
      }
    }
  }

  // Every material shares the same conservative animated reach. Avoid scanning
  // all vertices for a rest sphere that would immediately be overwritten.
  const p = ctx.P;
  const armReach =
    p.hipH * 0.5 +
    p.spineLen +
    p.chestLen +
    p.shoulderW * 0.52 +
    p.upperArm +
    p.foreArm +
    ctx.handR * 2.3;
  const legReach = p.hipH * 0.4 + p.thigh + p.shin + p.footLen + p.footH;
  const headReach = p.hipH * 0.5 + p.spineLen + p.chestLen + p.neckLen + p.headH + p.headR * 0.4;
  const bounds = new THREE.Sphere(
    new THREE.Vector3(0, p.hipY, 0),
    CULL_MARGIN + Math.max(armReach, legReach, headReach),
  );
  const groups: RigSkinGroup[] = [];
  for (const bucket of buckets.values()) {
    yield;
    for (const merged of mergeRigSurfaces(bucket.geometries)) {
      merged.boundingSphere = bounds.clone();
      merged.computeBoundingBox();
      groups.push({
        material: bucket.material,
        ...(bucket.materialKey !== undefined ? { materialKey: bucket.materialKey } : {}),
        geometry: merged,
        lod: bucket.lod,
        castShadow: bucket.castShadow,
        bone: bucket.bone,
      });
    }
  }
  // Moved surfaces are now owned by the buckets (or already released by their
  // merge). Only aliased originals remain owned by the intermediate body.
  for (const geometry of bodyReferences.keys()) if (!transferred.has(geometry)) geometry.dispose();

  const all = groups.slice();
  // Acquire immediately: creating the next athlete can evict an earlier
  // athlete's cache entry before React commits all of the match's rigs.
  const releaseDetails = retainSharedDetailMaterials(
    all.filter((group) => !group.materialKey).map((group) => group.material),
  );
  let disposed = false;
  return {
    root: boneOf.hips,
    bindMatrix,
    bones,
    skeleton,
    groups,
    all,
    boneOf,
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const group of all) group.geometry.dispose();
      skeleton.dispose();
      releaseDetails();
    },
  };
}

/** Local blend bands keep elbows, knees and the waist continuous under
 * flexion. Face, fingers and boots retain rigid attachments. No extra draws. */
/** The one-shot build used by tests, studios and officials. */
export function buildRigSkin(
  ctx: RigBodyContext,
  rootOffset: readonly [number, number, number],
  options?: { mergeLods?: boolean },
): RigSkin {
  return finishBuild(
    // `buildRigBody` also offers its sections to the geometry worker.
    // eslint-disable-next-line require-yield
    rigSkinSteps(ctx, rootOffset, options, function* (body) {
      return buildRigBody(body);
    }),
  );
}

function addSkinning(
  geometry: THREE.BufferGeometry,
  owner: RigJoint,
  indexOf: Record<RigJoint, number>,
  ctx: RigBodyContext,
  part: Exclude<keyof RigBody, "all">,
): void {
  const boneIndex = indexOf[owner];
  const p = ctx.P;
  const side = owner.endsWith("L") ? "L" : "R";
  const family = owner === "spine" || owner === "chest" ? owner : owner.slice(0, -1);
  let band: readonly [RigJoint, number, number, number] | undefined;
  switch (family) {
    case "spine":
      band = ["hips", 0, p.spineLen * 0.35, 1];
      break;
    case "chest":
      band = ["spine", 0, p.chestLen * 0.3, 1];
      break;
    case "arm":
      band = [`fore${side}`, -p.upperArm, p.armR * 1.5, 1];
      break;
    case "fore":
      band = [`arm${side}`, 0, p.armR * 1.5, -1];
      break;
    case "leg":
      band = [`knee${side}`, -p.thigh, p.legR * 1.6, 1];
      break;
    case "knee":
      band = [`leg${side}`, 0, p.legR * 1.6, -1];
      break;
  }
  const otherIndex = band ? indexOf[band[0]] : boneIndex;
  const positions = geometry.getAttribute("position");
  const openingLeg = geometry.getAttribute("openingLeg");
  const fingerOwner = geometry.getAttribute("fingerOwner");
  const count = positions.count;
  // Bone numbers are whole, but the shader reads floats. In whole numbers the
  // Windows driver built each program a second time, in the frame that first
  // drew it, and the arrival of the detailed athletes stopped the match.
  const skinIndex = new Float32Array(count * 4);
  const skinWeight = new Float32Array(count * 4);
  let slot = 0;
  const blendJoint = (proximal: RigJoint, distal: RigJoint, helper: CorrectiveJoint, t: number) => {
    const w = THREE.MathUtils.clamp(t, 0, 1);
    const corrective = 4 * w * (1 - w) * 0.7;
    skinIndex[slot] = indexOf[proximal];
    skinIndex[slot + 1] = indexOf[distal];
    skinIndex[slot + 2] = indexOf[helper];
    skinWeight[slot] = (1 - w) * (1 - corrective);
    skinWeight[slot + 1] = w * (1 - corrective);
    skinWeight[slot + 2] = corrective;
    skinWeight[slot + 3] = 0;
  };
  for (let i = 0; i < count; i += 1) {
    slot = i * 4;
    const distance = band ? (positions.getY(i) - band[1]) * band[3] : 1;
    const u = band ? Math.max(0, Math.min(1, (band[2] - distance) / (band[2] * 2))) : 0;
    const weight = u * u * (3 - 2 * u);
    skinIndex[i * 4] = boneIndex;
    skinIndex[i * 4 + 1] = otherIndex;
    skinWeight[i * 4] = 1 - weight;
    skinWeight[i * 4 + 1] = weight;
    if (family === "arm") {
      blendJoint(owner, `fore${side}`, `elbowVolume${side}`, weight);
    } else if (family === "fore") {
      blendJoint(`arm${side}`, owner, `elbowVolume${side}`, 1 - weight);
      const wristWeight =
        1 -
        THREE.MathUtils.smoothstep(
          positions.getY(i),
          -p.foreArm - p.armR * 0.45,
          -p.foreArm + p.armR * 0.8,
        );
      if (wristWeight > 0) blendJoint(owner, `hand${side}`, `wristVolume${side}`, wristWeight);
      // Keep the elbow stationary and spread wrist rotation progressively
      // through the distal forearm. The fourth slot already exists on GPU.
      const twist = THREE.MathUtils.smoothstep(-positions.getY(i) / p.foreArm, 0.16, 0.82);
      for (let c = 0; c < 3; c++) {
        if (skinIndex[i * 4 + c] !== boneIndex) continue;
        const share = skinWeight[i * 4 + c]! * twist;
        skinWeight[i * 4 + c] = skinWeight[i * 4 + c]! - share;
        skinIndex[i * 4 + 3] = indexOf[`forearmTwist${side}`];
        skinWeight[i * 4 + 3] = share;
        break;
      }
    } else if (family === "leg") {
      blendJoint(owner, `knee${side}`, `kneeVolume${side}`, weight);
    } else if (family === "knee") {
      blendJoint(`leg${side}`, owner, `kneeVolume${side}`, 1 - weight);
      const ankleWeight =
        1 -
        THREE.MathUtils.smoothstep(
          positions.getY(i),
          -p.shin - p.legR * 0.22,
          -p.shin + p.legR * 0.4,
        );
      if (ankleWeight > 0) blendJoint(owner, `ankle${side}`, `ankleVolume${side}`, ankleWeight);
    } else if (family === "hand") {
      const wristWeight =
        1 - THREE.MathUtils.smoothstep(positions.getY(i), -p.armR * 0.45, p.armR * 0.8);
      blendJoint(`forearmTwist${side}`, owner, `wristVolume${side}`, wristWeight);
    } else if (family === "ankle") {
      // Only the sock/socket follows ankle flexion; the boot last stays rigid.
      if (positions.getY(i) > -p.footH * 0.15)
        blendJoint(
          `knee${side}`,
          owner,
          `ankleVolume${side}`,
          1 - THREE.MathUtils.smoothstep(positions.getY(i), -p.footH * 0.1, p.footH * 0.24),
        );
    }
    if (part === "hips") {
      const x = positions.getX(i);
      const y = positions.getY(i);
      // The top stays at the waist; each opening follows its femur. The
      // centre panel divides the load gradually instead of tearing apart.
      const legWeight = 1 - THREE.MathUtils.smoothstep(y, -p.hipH * 0.85, p.hipH * 0.1);
      const opening = openingLeg?.getX(i) ?? 0;
      const left = opening
        ? opening > 0
          ? 1
          : 0
        : THREE.MathUtils.smoothstep(x, -p.hipW * 0.12, p.hipW * 0.12);
      skinIndex[i * 4 + 1] = indexOf.legL;
      skinIndex[i * 4 + 2] = indexOf.legR;
      skinWeight[i * 4] = 1 - legWeight;
      skinWeight[i * 4 + 1] = legWeight * left;
      skinWeight[i * 4 + 2] = legWeight * (1 - left);
      // Local cloth follows a single thigh except at the shared crotch.
      // Correct only the socket band; the hem retains its femur attachment.
      const socket = Math.sin(Math.PI * legWeight) ** 2 * Math.abs(left * 2 - 1) * 0.38;
      skinIndex[i * 4 + 3] = left > 0.5 ? indexOf.hipVolumeL : indexOf.hipVolumeR;
      for (let channel = 0; channel < 3; channel++)
        skinWeight[i * 4 + channel] = skinWeight[i * 4 + channel]! * (1 - socket);
      skinWeight[i * 4 + 3] = socket;
    }
    if (part === "spine") {
      // One continuous shirt spans the lumbar and chest bones. Its upper
      // rows must follow the chest, including arm raises and torso twists.
      const y = positions.getY(i);
      // The tucked hem follows the same hips as the shorts waistband. Blend
      // back to the lumbar motion above the waist so a kick can still bend
      // the shirt without lifting the tucked fabric through the waistband.
      const hemBlendEnd = p.spineLen * 0.28;
      if (!ctx.trousers && y < hemBlendEnd) {
        const lumbarWeight = (1 - weight) * THREE.MathUtils.smoothstep(y, 0, hemBlendEnd);
        skinWeight[slot] = lumbarWeight;
        skinWeight[slot + 1] = 1 - lumbarWeight;
      }
      // A loose hem hangs over the shorts and moves exactly as they do, so a
      // lifted knee pushes both cloths together instead of one through the other.
      const pelvisY = y + p.hipH * 0.5;
      if (!ctx.trousers && pelvisY < p.hipH * 0.1) {
        const x = positions.getX(i);
        const legWeight = 1 - THREE.MathUtils.smoothstep(pelvisY, -p.hipH * 0.85, p.hipH * 0.1);
        const left = THREE.MathUtils.smoothstep(x, -p.hipW * 0.12, p.hipW * 0.12);
        skinIndex[slot] = indexOf.legL;
        skinIndex[slot + 1] = indexOf.hips;
        skinIndex[slot + 2] = indexOf.legR;
        skinWeight[slot] = legWeight * left;
        skinWeight[slot + 1] = 1 - legWeight;
        skinWeight[slot + 2] = legWeight * (1 - left);
        continue;
      }
      const chestBlend = THREE.MathUtils.smoothstep(
        y,
        p.spineLen * 0.6,
        p.spineLen + p.chestLen * 0.2,
      );
      skinWeight[i * 4] = skinWeight[i * 4]! * (1 - chestBlend);
      skinWeight[i * 4 + 1] = skinWeight[i * 4 + 1]! * (1 - chestBlend);
      skinIndex[i * 4 + 2] = indexOf.chest;
      skinWeight[i * 4 + 2] = chestBlend;
      const shoulderBlend =
        THREE.MathUtils.smoothstep(
          y,
          p.spineLen + p.chestLen * 0.3,
          p.spineLen + p.chestLen * 0.8,
        ) *
        THREE.MathUtils.smoothstep(
          Math.abs(positions.getX(i)),
          p.chestW * 0.56,
          p.shoulderW * 0.49,
        ) *
        0.68;
      if (shoulderBlend > 0) {
        const side = positions.getX(i) > 0 ? "L" : "R";
        skinIndex[i * 4] = indexOf.spine;
        skinIndex[i * 4 + 1] = indexOf.chest;
        skinIndex[i * 4 + 2] = indexOf[`clav${side}`];
        skinIndex[i * 4 + 3] = indexOf[`shoulderVolume${side}`];
        skinWeight[i * 4] = (1 - chestBlend) * (1 - shoulderBlend);
        skinWeight[i * 4 + 1] = chestBlend * (1 - shoulderBlend);
        skinWeight[i * 4 + 2] = shoulderBlend * 0.22;
        skinWeight[i * 4 + 3] = shoulderBlend * 0.78;
      }
    }
    if (part === "head" || part === "hair") {
      // The sculpted chin and fitted beard share the animated jaw. No
      // duplicate chin mesh protrudes when the athlete breathes or shouts.
      // Below the seam of the lips the skin goes with it at once: easing in, the
      // lip of the distant face stayed behind and showed as a second one.
      const height = positions.getY(i) / p.headR;
      const lip =
        (1 - THREE.MathUtils.smoothstep(height, FACE.mouth - 0.002, FACE.mouth + 0.012)) *
        (1 - THREE.MathUtils.smoothstep(Math.abs(positions.getX(i)) / p.headR, 0.3, 0.55));
      const jawBlend =
        Math.max(lip, 1 - THREE.MathUtils.smoothstep(height, -0.95, -0.56)) *
        THREE.MathUtils.smoothstep(positions.getZ(i), -p.headD * 0.32, p.headD * 0.36);
      skinIndex[i * 4 + 1] = indexOf.jaw;
      skinWeight[i * 4] = 1 - jawBlend;
      skinWeight[i * 4 + 1] = jawBlend;
    }
    if (part === "face" && positions.getY(i) > p.headR * (FACE.eye + 0.088)) {
      // Only the separate eyebrow curves occupy this upper-face band. Their
      // pivots allow effort and celebration without moving the eye sockets.
      skinIndex[i * 4] = positions.getX(i) > 0 ? indexOf.browL : indexOf.browR;
      skinWeight[i * 4] = 1;
      skinWeight[i * 4 + 1] = 0;
    }
    if (part === "armL" || part === "armR") {
      const shoulderBlend = THREE.MathUtils.smoothstep(
        positions.getY(i),
        -p.armR * 1.8,
        p.armR * 1.0,
      );
      if (shoulderBlend > 0) {
        const side = part === "armL" ? "L" : "R";
        // Match the shirt's chest/clavicle weights at the medial seam.
        // The lateral deltoid follows the upper arm, including when raised.
        const x = positions.getX(i) * (side === "L" ? 1 : -1);
        const medial = 1 - THREE.MathUtils.smoothstep(x, -p.armR * 1.32, -p.armR * 0.28);
        const seam = medial * THREE.MathUtils.smoothstep(positions.getY(i), -p.armR * 1.36, 0);
        const anchor =
          seam *
          (1 -
            0.68 *
              THREE.MathUtils.smoothstep(
                x + p.shoulderW * 0.52,
                p.chestW * 0.56,
                p.shoulderW * 0.49,
              ));
        blendJoint(`clav${side}`, `arm${side}`, `shoulderVolume${side}`, 1 - shoulderBlend * 0.72);
        // Only redirect the proximal influence. Scaling all three weights
        // also attenuates the volume correction on a deep shoulder bend.
        const chestShare = skinWeight[slot]! * anchor;
        skinWeight[slot] = skinWeight[slot]! - chestShare;
        skinIndex[slot + 3] = indexOf.chest;
        skinWeight[slot + 3] = chestShare;
      }
    }
    if (part === "neck") {
      const neckWeight = THREE.MathUtils.smoothstep(positions.getY(i), 0, p.neckLen * 0.7);
      skinIndex[i * 4] = indexOf.chest;
      skinIndex[i * 4 + 1] = indexOf.neck;
      skinWeight[i * 4] = 1 - neckWeight;
      skinWeight[i * 4 + 1] = neckWeight;
      skinWeight[i * 4 + 2] = skinWeight[i * 4 + 3] = 0;
    }
    if (part === "handDetailL" || part === "handDetailR") {
      const side = part === "handDetailL" ? "L" : "R";
      const finger = fingerOwner.getX(i) as 0 | 1 | 2 | 3;
      const knuckleY = -ctx.handR * 1.29;
      const tipY = knuckleY - ctx.handR * (0.25 + FINGER_LENGTHS[finger] * 0.32);
      const tipWeight =
        1 -
        THREE.MathUtils.smoothstep(
          positions.getY(i),
          tipY - ctx.handR * 0.14,
          tipY + ctx.handR * 0.14,
        );
      const palmWeight = THREE.MathUtils.smoothstep(
        positions.getY(i),
        knuckleY - ctx.handR * 0.08,
        knuckleY + ctx.handR * 0.08,
      );
      skinIndex[i * 4] = indexOf[`finger${side}${finger}`];
      skinIndex[i * 4 + 1] = indexOf[`fingerTip${side}${finger}`];
      skinIndex[i * 4 + 2] = indexOf[`hand${side}`];
      skinWeight[i * 4] = (1 - tipWeight) * (1 - palmWeight);
      skinWeight[i * 4 + 1] = tipWeight * (1 - palmWeight);
      skinWeight[i * 4 + 2] = palmWeight;
    }
  }
  geometry.setAttribute("skinIndex", new THREE.Float32BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(skinWeight, 4));
  geometry.deleteAttribute("openingLeg");
  // Authoring metadata is consumed above. Every sibling surface must expose
  // the same attribute layout before the material/LOD geometry merge.
  geometry.deleteAttribute("waistBand");
  geometry.deleteAttribute("fingerOwner");
}

/**
 * Matriz de mundo da junta na pose de bind (a mesma usada para calcular as
 * inversas dos ossos). É o que a malha mesclada aplicaria na geometria.
 */
export function rigRestMatrix(skin: RigSkin, joint: RigJoint): THREE.Matrix4 {
  const chain: RigJoint[] = [];
  let cursor: RigJoint | null = joint;
  while (cursor) {
    chain.push(cursor);
    const parent = skin.boneOf[cursor].parent as THREE.Bone | null;
    cursor = parent?.name ? (parent.name as RigJoint) : null;
  }
  const matrix = skin.bindMatrix.clone();
  for (const step of chain.reverse()) matrix.multiply(skin.boneOf[step].matrix);
  return matrix;
}

/** Conta grupos de desenho de um atleta (usado em teste de orçamento). */
export function countRigSkin(skin: RigSkin): number {
  return skin.groups.length;
}
