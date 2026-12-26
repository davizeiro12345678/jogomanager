import { createShirtPrintAtlas } from "@/game/instanced-shirt-print";
import {
  shouldResetDistantPose,
  lerpAngleShortest,
  lerpPoseInto,
  type DistantPoseHistory,
} from "@/game/distant-pose-interpolation";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import * as THREE from "three";
import { OVER_SHADOWS } from "./pitch-casters";
import { PitchShadows, type PitchLight } from "./pitch-shadows";
import { softShadowTexture } from "./soft-shadow";
import {
  bootGrainNormal,
  hairStrandNormal,
  jerseyWeaveNormal,
  shortsPanelNormal,
} from "@/game/textures/fabric";
import { locomotionSupport, refineAthleticMechanics } from "./player-athletic-mechanics";
import {
  emptyPose,
  getClip,
  mixPose,
  selectClip,
  type ClipName,
  type Pose,
} from "@/game/animation";
import { gaitPoseAt, locomotionWeight } from "@/game/gait-kinematics";
import { previewLoopSeconds } from "@/game/animation-extra4";
import { actionMoment, clipAge, presentationTime } from "@/game/presentation-moment";
import { applyRunGesture, runGestureFor } from "@/game/run-gestures";
import { plantStride, strideLegs, strideShare } from "@/game/athlete-stride";
import { airborneFactor, clampPoseAnatomy, solveGroundContact } from "@/game/ground-contact";
import { useMatchSurface } from "@/game/graphics/surface-context-state";
import type { Kit } from "@/game/kits";
import {
  lowDetailBodyFor,
  lookFor,
  lookWithPhysique,
  proportionsFor,
  type PlayerLook,
  type Proportions,
} from "@/game/player-model";
import { LOW_HAIR_FAMILIES, lowHairFamily, type LowHairFamily } from "@/game/player-lod-hair";
import { follicleTone, MACHINE_CUT } from "@/game/player-sculpt";
import { createLowPlayerGeometries } from "@/game/player-lod-geometry";
import { applyLowKitShader, lowKitPattern } from "@/game/player-lod-kit";
import { LowShortsAnimator } from "@/game/player-lod-shorts";
import { LowTorsoAnimator } from "@/game/player-lod-torso";
import { armAlbedo, bootAlbedo, clothAlbedo, skinAlbedo } from "@/game/player-morphology";
import { applyClothSurface, applySkinSurface, coveredLimb } from "@/game/body-surface";
import { castLimbs, castTrunk } from "@/game/athlete-capsules";
import { underStands } from "@/game/stand-shade";
import {
  appendPlayerInstance,
  capturePlayerPalette,
  type PlayerInstancePalette,
} from "@/game/player-instance-batch";
import { censusRef } from "@/game/scene-census";
import { placeRotatedInstanceJoint, placeScaledInstancePart } from "@/game/instance-transform";
import type { SimPlayer, SimView } from "@/game/sim";
import { visualMotionFor } from "@/game/visual-motion";
import { footballSupportFor, refineFootballAction, runningLeanShare } from "@/game/football-action";
import {
  applyBallAttention,
  presentedAction,
  refineAthletePosture,
  shoulderPose,
  settleControlArms,
} from "@/game/athlete-posture";
import { spineRollForAction } from "@/game/rig-correctives";
import { visualDataFor } from "@/game/visual-frame-cache";
import { getDominantFoot } from "@/game/visual-context";
import { AthletePoseBlender } from "@/game/athlete-pose-blender";
import {
  GOAL_PRESENTATION_SECONDS,
  goalPresentationFor,
  type GoalFocusRef,
} from "@/game/goal-choreography";

type LowPlayersProps = {
  sim: SimView;
  homeKit: Kit;
  awayKit: Kit;
  homeGkKit: Kit;
  awayGkKit: Kit;
  goalPulse?: MutableRefObject<number>;
  goalFocus?: GoalFocusRef | undefined;
  excluded?: ReadonlySet<string>;
  simplified?: boolean;
  compactGeometry?: boolean;
  /** Desktop Alta: denser instanced meshes, same draws. */
  ultraGeometry?: boolean;
  paused?: boolean;
  previewAt?: number | undefined;
  lookOverrides?: ReadonlyMap<string, PlayerLook> | undefined;
  previewClip?: ClipName | undefined;
  lightPosition?: readonly [number, number, number] | undefined;
  webgl2?: boolean;
  shirtPrints?: boolean;
  /** Silhouettes on the grass; without it each athlete keeps the round blob. */
  pitchLight?: PitchLight | undefined;
};
const MAX_PLAYERS = 22;
const SIDES = [1, -1] as const;
const SOCK_BATCHES = ["socksLow", "socksMid", "socksHigh"] as const;
const BODY_BATCHES = ["torso", "hips", "head", ...LOW_HAIR_FAMILIES, "neck", "shadow"] as const;
const LIMB_BATCHES = [
  "arms",
  "forearms",
  "hands",
  "sleeves",
  "thighs",
  "shins",
  ...SOCK_BATCHES,
  "boots",
] as const;
const ALL_BATCHES = [...BODY_BATCHES, ...LIMB_BATCHES] as const;
type Batch = (typeof BODY_BATCHES)[number] | (typeof LIMB_BATCHES)[number];
const BODY_BATCH_SET = new Set<Batch>(BODY_BATCHES);
const HAIR_BATCH_SET = new Set<Batch>(LOW_HAIR_FAMILIES);
const SKIN_BATCH_SET = new Set<Batch>([
  "head",
  "neck",
  "arms",
  "forearms",
  "hands",
  "thighs",
  "shins",
]);

type CachedDistantPose = DistantPoseHistory & {
  owner: SimPlayer["pid"] | null;
  lastYaw: number;
  lastLeanX: number;
  lastLeanZ: number;
  lastSpread: number;
  from: Pose;
  output: Pose;
  blend: boolean;
  lastY: number;
  lastShift: number;
  valid: boolean;
  time: number;
  pose: Pose;
  rootY: number;
  stanceSpread: number;
  facingYaw: number;
  leanX: number;
  leanZ: number;
  shift: number;
  action: SimPlayer["action"];
};

/** Shared anatomy and movement, drawn as a small set of instanced surfaces. */
export function LowPlayers({
  sim,
  homeKit,
  awayKit,
  homeGkKit,
  awayGkKit,
  goalPulse,
  goalFocus,
  excluded,
  paused = false,
  previewAt,
  lookOverrides,
  previewClip,
  simplified = false,
  compactGeometry = simplified,
  ultraGeometry = false,
  lightPosition,
  webgl2 = true,
  shirtPrints = false,
  pitchLight,
}: LowPlayersProps) {
  const invalidate = useThree((state) => state.invalidate);
  const refs = useRef<Partial<Record<Batch, THREE.InstancedMesh>>>({});
  const palettes = useRef<Partial<Record<Batch, PlayerInstancePalette>>>({});
  const painted = useRef(false);
  const sampled = useRef<number | undefined>(undefined);
  const meshRefs = useMemo(
    () =>
      Object.fromEntries(
        ALL_BATCHES.map((name) => [
          name,
          (mesh: THREE.InstancedMesh | null) => {
            const previous = refs.current[name];
            if (previous && previous !== mesh) previous.dispose();
            if (mesh) refs.current[name] = mesh;
            else delete refs.current[name];
          },
        ]),
      ) as Record<Batch, (mesh: THREE.InstancedMesh | null) => void>,
    [],
  );
  const poseSamples = useMemo<CachedDistantPose[]>(
    () =>
      Array.from({ length: MAX_PLAYERS }, () => ({
        valid: false,
        owner: null,
        playerId: "",
        rootX: 0,
        rootZ: 0,
        simTime: 0,
        wasHidden: true,
        lastYaw: 0,
        lastLeanX: 0,
        lastLeanZ: 0,
        lastSpread: 0,
        from: emptyPose(),
        output: emptyPose(),
        blend: false,
        lastY: 0,
        lastShift: 0,
        time: -Infinity,
        pose: emptyPose(),
        rootY: 0,
        stanceSpread: 0,
        facingYaw: 0,
        leanX: 0,
        leanZ: 0,
        shift: 0,
        action: null,
      })),
    [],
  );
  const shortsSlotOwner = useRef(new Int8Array(MAX_PLAYERS).fill(-1));
  const torsoSlotOwner = useRef(new Int8Array(MAX_PLAYERS).fill(-1));
  const looks = useMemo(
    () =>
      sim.players.map(
        (p) =>
          lookOverrides?.get(p.id) ??
          lookWithPhysique(lookFor(p.pid, p.pos, p.number === 10), {
            height: p.heightCm,
            weight: p.weightKg,
          }),
      ),
    [sim.players, lookOverrides],
  );
  const proportions = useMemo(() => looks.map(proportionsFor), [looks]);
  const shapes = useMemo(() => proportions.map(lowDetailBodyFor), [proportions]);
  const dominantFeet = useMemo(
    () => sim.players.map((player) => getDominantFoot(player.pid)),
    [sim.players],
  );
  const poseBlenders = useMemo(
    () => sim.players.map(() => new AthletePoseBlender()),
    [sim.players],
  );
  const surface = useMatchSurface();
  const wetAmount = surface.wet > 0 ? 1 : 0;
  // Culling and pose cadence are independent of the silhouette resolution.
  const geometries = useMemo(
    () => createLowPlayerGeometries(ultraGeometry ? "ultra" : compactGeometry),
    [compactGeometry, ultraGeometry],
  );
  const shadowTexture = useMemo(softShadowTexture, []);
  const silhouettes = useMemo(
    () => (pitchLight ? new PitchShadows(pitchLight, compactGeometry ? 0.5 : 0.75) : null),
    [pitchLight, compactGeometry],
  );
  useEffect(() => () => silhouettes?.dispose(), [silhouettes]);
  const prints = useMemo(
    () => (webgl2 && shirtPrints ? createShirtPrintAtlas() : null),
    [webgl2, shirtPrints],
  );
  useEffect(() => () => prints?.texture.dispose(), [prints]);
  // The surfaces of the detailed athlete of Alta; Média has plain ones up close too.
  const surfaces = webgl2 && !compactGeometry;
  const materials = useMemo(() => {
    const useMaps = !simplified && webgl2;
    const shadow = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      color: "#030704",
      transparent: true,
      opacity: 0.64,
      depthWrite: false,
    });
    const torso = new THREE.MeshStandardMaterial({
      color: "white",
      roughness: 0.84,
      envMapIntensity: 0.58,
      ...(useMaps
        ? { normalMap: jerseyWeaveNormal(), normalScale: new THREE.Vector2(0.28, 0.28) }
        : {}),
    });
    if (webgl2) applyLowKitShader(torso, 0, prints?.texture, surfaces);
    const boots = new THREE.MeshStandardMaterial({
      color: "white",
      vertexColors: true,
      roughness: 0.36,
      metalness: 0.06,
      envMapIntensity: 0.7,
      ...(useMaps
        ? { normalMap: bootGrainNormal(), normalScale: new THREE.Vector2(0.26, 0.26) }
        : {}),
    });
    const skin = new THREE.MeshStandardMaterial({
      color: "white",
      vertexColors: true,
      roughness: 0.84,
      envMapIntensity: 0.48,
    });
    const cloth = new THREE.MeshStandardMaterial({
      color: "white",
      vertexColors: true,
      roughness: 0.88,
      envMapIntensity: 0.52,
      ...(useMaps
        ? { normalMap: shortsPanelNormal(), normalScale: new THREE.Vector2(0.22, 0.22) }
        : {}),
    });
    // Socks hug the calf and sleeves are too short to hang: cloth, no creases.
    const knit = cloth.clone();
    // The same skin and cloth as the detailed athlete: a promotion changes the
    // sharpness of the body, never its colour.
    if (surfaces) {
      applySkinSurface(skin);
      applyClothSurface(cloth, [0, 0, 0, 1]);
    }
    const hair = new THREE.MeshStandardMaterial({
      color: "white",
      vertexColors: true,
      roughness: 0.92,
      metalness: 0,
      envMapIntensity: 0.18,
      ...(useMaps
        ? { normalMap: hairStrandNormal(), normalScale: new THREE.Vector2(0.14, 0.22) }
        : {}),
    });
    for (const material of [torso, boots, skin, cloth, knit, hair]) underStands(material);
    return { shadow, torso, boots, skin, cloth, knit, hair };
  }, [shadowTexture, webgl2, simplified, surfaces, prints]);
  const kitSource = useMemo(() => new Float32Array(MAX_PLAYERS * 4), []);
  const kitAttribute = useMemo(() => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PLAYERS * 4), 4);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometries["torso"]!.setAttribute("lowKit", attribute);
    return attribute;
  }, [geometries]);
  const visibility = useMemo(
    () => ({
      projection: new THREE.Matrix4(),
      frustum: new THREE.Frustum(),
      bounds: new THREE.Sphere(new THREE.Vector3(), 2.2),
    }),
    [],
  );
  const shortsAnimator = useMemo(() => new LowShortsAnimator(geometries["hips"]!), [geometries]);
  const torsoAnimator = useMemo(() => new LowTorsoAnimator(geometries["torso"]!), [geometries]);
  const gaitBuffer = useRef(emptyPose());
  const rootY = useRef(new Float32Array(MAX_PLAYERS));
  const tmp = useMemo(
    () => ({
      root: new THREE.Matrix4(),
      hips: new THREE.Matrix4(),
      spine: new THREE.Matrix4(),
      chest: new THREE.Matrix4(),
      neck: new THREE.Matrix4(),
      head: new THREE.Matrix4(),
      arm: new THREE.Matrix4(),
      clavicle: new THREE.Matrix4(),
      fore: new THREE.Matrix4(),
      thigh: new THREE.Matrix4(),
      shin: new THREE.Matrix4(),
      ankle: new THREE.Matrix4(),
      part: new THREE.Matrix4(),
      position: new THREE.Vector3(),
      scale: new THREE.Vector3(),
      quaternion: new THREE.Quaternion(),
      euler: new THREE.Euler(),
    }),
    [],
  );
  useLayoutEffect(() => {
    const uniforms = materials.torso.userData["lowKitUniforms"] as
      { uLowWet?: { value: number } } | undefined;
    if (uniforms?.uLowWet) uniforms.uLowWet.value = wetAmount;
    materials.torso.roughness = 0.85 - wetAmount * 0.16;
    materials.cloth.roughness = materials.knit.roughness = 0.88 - wetAmount * 0.16;
    materials.skin.roughness = 0.86 - wetAmount * 0.12;
    materials.boots.roughness = 0.38 - wetAmount * 0.12;
    materials.shadow.opacity = 0.49 - wetAmount * 0.06;
  }, [materials, wetAmount]);
  useLayoutEffect(() => {
    painted.current = false;
    for (const entry of poseSamples) entry.valid = false;
    shortsSlotOwner.current.fill(-1);
    torsoSlotOwner.current.fill(-1);
  }, [sim.players, lookOverrides, geometries, materials, poseSamples]);
  useEffect(
    () => () => {
      shortsAnimator.dispose();
      torsoAnimator.dispose();
      Object.values(geometries).forEach((geometry) => geometry.dispose());
      Object.values(materials).forEach((material) => material.dispose());
    },
    [geometries, materials, shortsAnimator, torsoAnimator],
  );
  useLayoutEffect(() => {
    const color = new THREE.Color();
    sim.players.slice(0, MAX_PLAYERS).forEach((player, index) => {
      const look = looks[index]!;
      const skinColor = skinAlbedo(look.skin);
      const kit =
        player.pos === "GK"
          ? player.side === "home"
            ? homeGkKit
            : awayGkKit
          : player.side === "home"
            ? homeKit
            : awayKit;
      const set = (batch: Batch, i: number, hex: string) =>
        refs.current[batch]?.setColorAt(i, color.set(hex));
      const limb = (batch: Batch, i: number, hex: string) => {
        color.set(hex);
        if (surfaces && hex !== skinColor) coveredLimb(color);
        refs.current[batch]?.setColorAt(i, color);
      };
      set("torso", index, clothAlbedo(kit.base));
      color.set(kit.detail);
      kitSource.set([color.r, color.g, color.b, lowKitPattern(kit.pattern)], index * 4);
      set("hips", index, clothAlbedo(kit.shorts));
      set("head", index, skinColor);
      set("neck", index, skinColor);
      // A machine cut keeps the shadow of its follicles, not a polished dome.
      const cut = MACHINE_CUT[look.hairStyle];
      for (const family of LOW_HAIR_FAMILIES) set(family, index, look.hairColor);
      if (cut) refs.current.cropped?.setColorAt(index, follicleTone(look, cut));
      for (let side = 0; side < 2; side++) {
        const i = index * 2 + side;
        limb("arms", i, armAlbedo(look, kit.base));
        limb("forearms", i, armAlbedo(look, kit.base));
        limb("hands", i, look.gloves ? look.gloveColor : skinColor);
        set("sleeves", i, clothAlbedo(kit.pattern === "sleeves" ? kit.detail : kit.base));
        set("thighs", i, skinColor);
        set("shins", i, skinColor);
        for (const sockBatch of SOCK_BATCHES) set(sockBatch, i, clothAlbedo(kit.socks));
        set("boots", i, bootAlbedo(look.bootColor));
      }
    });
    for (const [name, mesh] of Object.entries(refs.current)) {
      palettes.current[name as Batch] = capturePlayerPalette(mesh);
      mesh.count = 0;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
    }
    painted.current = false;
    // A paused studio uses demand rendering. The palette must exist before
    // the first pose is sampled, including after an appearance change.
    invalidate();
  }, [
    invalidate,
    sim.players,
    looks,
    homeKit,
    awayKit,
    homeGkKit,
    awayGkKit,
    kitSource,
    geometries,
    materials,
    surfaces,
  ]);
  useFrame(({ clock, camera, frameloop }, rawDt) => {
    // A model mounted while paused still needs its first set of matrices.
    if (paused && painted.current && sampled.current === previewAt) return;
    if (!palettes.current.torso) return;
    sampled.current = previewAt;
    painted.current = true;
    const dt = Math.min(rawDt, 0.1);
    const shown = presentationTime(sim, clock.elapsedTime, frameloop !== "demand");
    visibility.projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    visibility.frustum.setFromProjectionMatrix(visibility.projection);
    const meshes = refs.current;
    for (const batch of ALL_BATCHES) {
      const mesh = meshes[batch];
      if (mesh) mesh.count = 0;
    }
    if (silhouettes) silhouettes.used = 0;
    const commit = (batch: Batch, source: number) => {
      const mesh = meshes[batch];
      const palette = palettes.current[batch];
      if (mesh && palette) {
        if (batch === "torso" && prints) prints.draw(source, sim.players[source]!);
        if (batch === "torso" && palette.sources[mesh.count] !== source) {
          const offset = source * 4;
          kitAttribute.setXYZW(
            mesh.count,
            kitSource[offset]!,
            kitSource[offset + 1]!,
            kitSource[offset + 2]!,
            kitSource[offset + 3]! + (prints ? source * 8 : 0),
          );
          kitAttribute.needsUpdate = true;
        }
        appendPlayerInstance(mesh, palette, source, part);
      }
    };
    const visual = visualDataFor(sim);
    const {
      root,
      hips,
      spine,
      chest,
      neck,
      head,
      clavicle,
      arm,
      fore,
      thigh,
      shin,
      ankle,
      part,
      position,
      scale,
      quaternion,
      euler,
    } = tmp;
    const joint = placeRotatedInstanceJoint;
    let seen = true;
    const draw = (
      batch: Batch,
      i: number,
      parent: THREE.Matrix4,
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
    ) => {
      if (!seen || sx === 0 || sy === 0 || sz === 0) return;
      placeScaledInstancePart(part, parent, x, y, z, sx, sy, sz);
      commit(batch, i);
    };
    const crown = (family: LowHairFamily, i: number, p: Proportions, height: number) =>
      draw(family, i, tmp.head, 0, 0, 0, p.headW * 2, p.headR * 2 * height, p.headD * 2);
    const keyX = lightPosition?.[0] ?? 52;
    const keyZ = lightPosition?.[2] ?? 68;
    const keyLen = Math.hypot(keyX, keyZ) || 1;
    const shadowStretch =
      1 + Math.min(2.4, keyLen / Math.max(12, Math.abs(lightPosition?.[1] ?? 65))) * 0.7;
    const shadowYaw = Math.atan2(keyX, keyZ);
    const shadowOffsetX = (-keyX / keyLen) * (0.14 + (shadowStretch - 1) * 0.18);
    const shadowOffsetZ = (-keyZ / keyLen) * (0.14 + (shadowStretch - 1) * 0.18);
    // Without silhouettes: contact under the boots plus an oval away from the key.
    const blob = (index: number, x: number, z: number, spread: number) => {
      if (silhouettes) return;
      position.set(x, 0.017, z);
      quaternion.setFromEuler(euler.set(-Math.PI / 2, 0, 0, "XYZ"));
      scale.set(0.45 + spread * 0.14, 0.45 + spread * 0.14, 1);
      part.compose(position, quaternion, scale);
      commit("shadow", index);
      position.set(x + shadowOffsetX, 0.014, z + shadowOffsetZ);
      quaternion.setFromEuler(euler.set(-Math.PI / 2, 0, shadowYaw, "XYZ"));
      scale.set(0.36 + spread * 0.1, (0.46 + spread * 0.16) * shadowStretch, 1);
      part.compose(position, quaternion, scale);
      commit("shadow", index);
    };

    for (let index = 0; index < Math.min(sim.players.length, MAX_PLAYERS); index++) {
      const player = sim.players[index]!;
      const poseCache = poseSamples[index]!;
      if (player.sentOff) {
        poseCache.wasHidden = true;
        continue;
      }
      const goalPresentation = goalPresentationFor(
        player,
        goalFocus?.current ?? null,
        goalPulse?.current ?? 0,
      );
      const rootX = goalPresentation?.rootX ?? player.x;
      const rootZ = goalPresentation?.rootZ ?? player.z;
      // Cull before clip evaluation, contact IK, morphs and matrix uploads.
      // The padded whole-body sphere includes jumps and goal choreography.
      const { bounds } = visibility;
      bounds.center.set(rootX, 1, rootZ);
      bounds.radius = 2.2;
      seen = visibility.frustum.intersectsSphere(bounds);
      let casts = false;
      if (!seen && silhouettes) {
        bounds.copy(silhouettes.bounds);
        bounds.center.x += rootX;
        bounds.center.z += rootZ;
        casts = visibility.frustum.intersectsSphere(bounds);
      }
      if (!seen && !casts) {
        poseCache.wasHidden = true;
        continue;
      }
      if (excluded?.has(player.id)) {
        poseCache.wasHidden = true;
        blob(index, rootX, rootZ, 0);
        continue;
      }

      const p = proportions[index]!;
      const shape = shapes[index]!;
      const look = looks[index]!;

      const dxCam = rootX - camera.position.x;
      const dyCam = 1 - camera.position.y;
      const dzCam = rootZ - camera.position.z;
      const isFar = dxCam * dxCam + dyCam * dyCam + dzCam * dzCam > 1600;
      const elapsed = clock.elapsedTime - poseCache.time;
      const continuous =
        !shouldResetDistantPose(poseCache, {
          playerId: player.id,
          rootX,
          rootZ,
          simTime: sim.time,
        }) &&
        poseCache.owner === player.pid &&
        elapsed >= 0 &&
        elapsed < 0.11 &&
        (poseCache.rootX - rootX) ** 2 + (poseCache.rootZ - rootZ) ** 2 < 4;
      const ballDistance = Math.hypot(sim.ball.x - player.x, sim.ball.z - player.z);
      // Out of frame only the shadow shows, and it reads the same at half the rate.
      const distant =
        (isFar || !seen) &&
        previewAt === undefined &&
        !paused &&
        !goalPresentation &&
        !player.action &&
        player.actionT <= 0 &&
        ballDistance > 6;
      const due = !continuous || !distant || !poseCache.blend || elapsed >= 1 / 30 - 0.0001;

      let pose: Pose;
      let resolvedRootY: number;
      let stanceSpread: number;
      let facingYaw: number;
      let leanX: number;
      let leanZ: number;
      let shift: number;
      let action: SimPlayer["action"];

      if (due) {
        action =
          goalPresentation?.action ??
          (previewAt === undefined
            ? presentedAction(player.action, sim.ball.holder === player.id, sim.ball.height)
            : player.action);
        const sampleDt = continuous ? Math.min(0.067, elapsed) : dt;
        const motion = visualMotionFor(
          sim,
          player,
          sim.ball,
          look.seed,
          p.thigh + p.shin,
          clock.elapsedTime,
          sim.possession !== player.side && ballDistance < 12,
          true,
        );
        const speed = motion.speed;
        const actionSeed = actionMoment(sim, player.id, action, player.actionT, sim.time);
        const clip =
          previewClip ??
          selectClip({
            isGK: player.pos === "GK",
            action,
            actionT: goalPresentation ? 1 - goalPresentation.progress : player.actionT,
            actionDur: goalPresentation ? 1 : player.actionDur,
            actionSeed: goalPresentation?.actionSeed ?? actionSeed,
            speed,
            hasBall: sim.ball.holder === player.id,
            ballDist: ballDistance,
            stamina: player.stamina,
            defending: sim.possession !== player.side,
            stopped: speed < 0.35,
            seed: look.seed % 97,
            time: shown,
          });
        const age = clipAge(sim, player.id, clip, shown);
        // The studio plays a choreographed clip from start to end on both bodies.
        const loop = previewClip ? previewLoopSeconds(previewClip) : 1.4;
        const looped = (previewClip ? clock.elapsedTime : shown) % loop;
        const u =
          previewAt ??
          goalPresentation?.progress ??
          (action && player.actionDur > 0
            ? Math.max(0, Math.min(1, 1 - player.actionT / player.actionDur))
            : looped / loop);
        const authored = getClip(clip)({
          t:
            previewAt !== undefined
              ? previewAt * (player.actionDur || 1.4)
              : goalPresentation
                ? goalPresentation.progress * GOAL_PRESENTATION_SECONDS
                : previewClip && loop > 1.4
                  ? looped
                  : !action && speed < 0.35
                    ? age
                    : clock.elapsedTime,
          u,
          speed,
          stride: Math.min(1, speed / 7),
          seed: look.seed % 97,
        });
        const gaitWeight = locomotionWeight(speed, action, clip);
        const legs = strideShare(speed, action, clip);
        if (gaitWeight > 0 || legs > 0)
          mixPose(
            authored,
            gaitPoseAt(motion.phase, speed, p, gaitBuffer.current, {
              forward: motion.forward,
              lateral: motion.lateral,
              turnRate: motion.turnRate,
              stamina: player.stamina,
              hasBall: sim.ball.holder === player.id,
              style: look.seed,
            }).pose,
            gaitWeight,
            authored,
          );
        const actionContext = visual?.actionContexts[index];
        const usedFoot = actionContext?.action ? actionContext.usedFoot : dominantFeet[index]!;
        refineFootballAction(authored, action, u, p, usedFoot);
        strideLegs(authored, gaitBuffer.current, legs);
        facingYaw = motion.yaw;
        if (goalPresentation?.facingYaw !== undefined) {
          const delta = Math.atan2(
            Math.sin(goalPresentation.facingYaw - motion.yaw),
            Math.cos(goalPresentation.facingYaw - motion.yaw),
          );
          facingYaw += delta * goalPresentation.facingWeight;
        }
        applyBallAttention(
          authored,
          p,
          (goalPresentation?.attentionX ?? sim.ball.x) - rootX,
          (goalPresentation?.attentionZ ?? sim.ball.z) - rootZ,
          goalPresentation ? 1.55 : sim.ball.height,
          facingYaw,
        );
        refineAthletePosture(authored, {
          time: clock.elapsedTime,
          phase: motion.phase,
          speed,
          seed: look.seed % 97,
          stamina: player.stamina,
          accelerationLean: motion.accelerationLean,
          turnRate: motion.turnRate,
          hasAction: Boolean(action),
          defending: sim.possession !== player.side,
        });
        refineAthleticMechanics(authored, motion, gaitWeight, sim.possession !== player.side);
        applyRunGesture(
          authored,
          runGestureFor(sim, player.id, {
            seed: look.seed,
            time: clock.elapsedTime,
            speed,
            ballDistance,
            attacking: sim.possession === player.side,
            eligible:
              !action &&
              player.pos !== "GK" &&
              !goalPresentation &&
              !previewClip &&
              previewAt === undefined &&
              sim.ball.holder !== player.id,
          }),
        );
        pose = clampPoseAnatomy(
          poseBlenders[index]!.sample(clampPoseAnatomy(authored), sampleDt, {
            clip,
            action,
            progress: u,
            instant: !continuous || paused || previewAt !== undefined,
            resting: !action && speed < 0.35,
            body: gaitWeight,
            legs,
          }),
        );
        const actionSupport = footballSupportFor(action, u, p.hipW, usedFoot);
        shift =
          Math.max(-1, Math.min(1, pose.legRPitch - pose.legLPitch)) *
            0.045 *
            Math.min(1, speed / 4) +
          actionSupport.shiftX;
        const leanShare = runningLeanShare(action, u);
        leanX = motion.leanX * leanShare;
        leanZ = motion.leanZ * leanShare;
        const support = locomotionSupport(motion.phase, speed, legs);
        if (legs > 0) plantStride(pose, p, motion, legs, support, shift, shift * 1.2);
        const ground = solveGroundContact({
          P: p,
          pose,
          hipShiftX: shift,
          hipRollOffset: shift * 1.2,
          leanX,
          leanZ,
          airborne: airborneFactor(clip, pose.hipY),
          previousRootY: rootY.current[index] ?? 0,
          dt: previewAt !== undefined || !continuous ? 1 : sampleDt,
          plantedFoot: actionSupport.plantedFoot,
          gaitSupport: support,
          bodyContact: actionSupport.bodyContact,
        });
        rootY.current[index] = ground.rootY;
        pose.ankleL += ground.ankleLFix;
        pose.ankleR += ground.ankleRFix;
        clampPoseAnatomy(pose);
        if (player.pos !== "GK" && !goalPresentation && !previewClip)
          settleControlArms(pose, speed, sim.ball.holder === player.id, action);
        resolvedRootY = ground.rootY;
        stanceSpread = ground.stanceSpread;
        const interpolate = distant && continuous && poseCache.blend;
        Object.assign(poseCache.from, interpolate ? poseCache.pose : pose);
        poseCache.lastY = interpolate ? poseCache.rootY : resolvedRootY;
        poseCache.lastShift = interpolate ? poseCache.shift : shift;
        poseCache.blend = distant;
        poseCache.owner = player.pid;
        poseCache.rootX = rootX;
        poseCache.rootZ = rootZ;
        poseCache.playerId = player.id;
        poseCache.simTime = sim.time;
        poseCache.wasHidden = false;
        poseCache.lastYaw = interpolate ? poseCache.facingYaw : facingYaw;
        poseCache.lastSpread = interpolate ? poseCache.stanceSpread : stanceSpread;
        poseCache.lastLeanX = interpolate ? poseCache.leanX : leanX;
        poseCache.lastLeanZ = interpolate ? poseCache.leanZ : leanZ;
        Object.assign(poseCache.pose, pose);
        poseCache.rootY = resolvedRootY;
        poseCache.stanceSpread = stanceSpread;
        poseCache.facingYaw = facingYaw;
        poseCache.leanX = leanX;
        poseCache.leanZ = leanZ;
        poseCache.shift = shift;
        poseCache.action = action;
        poseCache.time = clock.elapsedTime;
        poseCache.valid = true;
      } else {
        pose = poseCache.pose;
        resolvedRootY = poseCache.rootY;
        stanceSpread = poseCache.stanceSpread;
        facingYaw = poseCache.facingYaw;
        leanX = poseCache.leanX;
        leanZ = poseCache.leanZ;
        shift = poseCache.shift;
        action = poseCache.action;
      }

      // Interpolate only the distant skeleton. Worker positions already have their own clock.
      if (poseCache.blend) {
        const t = Math.min(1, (clock.elapsedTime - poseCache.time) * 30);
        pose = lerpPoseInto(poseCache.from, poseCache.pose, t, poseCache.output);
        facingYaw = lerpAngleShortest(poseCache.lastYaw, facingYaw, t);
        stanceSpread = poseCache.lastSpread + (stanceSpread - poseCache.lastSpread) * t;
        leanX = poseCache.lastLeanX + (leanX - poseCache.lastLeanX) * t;
        leanZ = poseCache.lastLeanZ + (leanZ - poseCache.lastLeanZ) * t;
        resolvedRootY = poseCache.lastY + (resolvedRootY - poseCache.lastY) * t;
        shift = poseCache.lastShift + (shift - poseCache.lastShift) * t;
      }
      position.set(rootX, resolvedRootY, rootZ);
      scale.set(1, 1, 1);
      quaternion.setFromEuler(euler.set(leanX, facingYaw, leanZ, "YXZ"));
      root.compose(position, quaternion, scale);
      joint(
        hips,
        root,
        shift,
        p.hipY + pose.hipY,
        0,
        pose.hipPitch,
        pose.hipYaw,
        pose.hipRoll + shift * 1.2,
      );
      draw("hips", index, hips, 0, 0, 0, p.hipW, p.hipH, p.chestD / 0.47);
      const shortsMesh = meshes.hips;
      if (seen && shortsMesh && shortsMesh.count > 0) {
        const shortsSlot = shortsMesh.count - 1;
        if (due || shortsSlotOwner.current[shortsSlot] !== index || !shortsMesh.morphTexture) {
          shortsAnimator.update(shortsMesh, shortsSlot, pose, p.hipW, p.hipH, p.chestD / 0.47);
          shortsSlotOwner.current[shortsSlot] = index;
        }
      }
      joint(
        spine,
        hips,
        0,
        p.hipH * 0.5,
        0,
        pose.spine,
        -pose.hipYaw * 0.45,
        spineRollForAction(pose.hipRoll, action),
      );
      draw(
        "torso",
        index,
        spine,
        0,
        shape.torsoCenterY - p.hipY - p.hipH * 0.5,
        0,
        shape.torsoWidth,
        shape.torsoHeight,
        shape.torsoDepth,
      );
      const torsoMesh = meshes.torso;
      if (seen && torsoMesh && torsoMesh.count > 0) {
        const torsoSlot = torsoMesh.count - 1;
        if (due || torsoSlotOwner.current[torsoSlot] !== index || !torsoMesh.morphTexture) {
          torsoAnimator.update(
            torsoMesh,
            torsoSlot,
            pose.chest + p.posture,
            -pose.hipYaw * 0.6,
            p.spineLen - (shape.torsoCenterY - p.hipY - p.hipH * 0.5),
            shape.torsoWidth,
            shape.torsoHeight,
            shape.torsoDepth,
          );
          torsoSlotOwner.current[torsoSlot] = index;
        }
      }
      joint(chest, spine, 0, p.spineLen, 0, pose.chest + p.posture, -pose.hipYaw * 0.6);
      joint(neck, chest, 0, p.chestLen, 0, pose.headPitch, pose.headYaw);
      if (silhouettes) castTrunk(silhouettes, hips, chest, neck, p);
      draw("neck", index, neck, 0, p.neckLen * 0.5, 0, p.neckR * 2, p.neckLen * 1.15, p.neckR * 2);
      joint(head, neck, 0, p.neckLen + p.headR * 0.66, 0);
      draw("head", index, head, 0, 0, 0, p.headW * 2, p.headR * 2, p.headD * 2);
      const family = lowHairFamily(look.hairStyle);
      // The shell must clear the crown: any lower and the skull shows through.
      if (look.hairStyle in MACHINE_CUT) crown("cropped", index, p, 0.985);
      if (family === "crest" || !(look.hairStyle in MACHINE_CUT))
        crown(family, index, p, (look.hairStyle === "afro" ? 1.13 : 1) * look.hairVolume);
      for (const side of SIDES) {
        const i = index * 2 + (side === 1 ? 0 : 1);
        const left = side === 1;
        const shoulder = shoulderPose(
          left ? pose.armLPitch : pose.armRPitch,
          left ? pose.armLRoll : pose.armRRoll,
        );
        joint(
          clavicle,
          chest,
          side * p.shoulderW * 0.12,
          p.chestLen * 0.84,
          0,
          shoulder.clavPitch,
          0,
          shoulder.clavRoll,
        );
        joint(
          arm,
          clavicle,
          side * p.shoulderW * 0.4,
          0,
          0,
          shoulder.armPitch,
          shoulder.armYaw,
          shoulder.armRoll,
        );
        draw("arms", i, arm, 0, -p.upperArm * 0.5, 0, p.armR * 2, p.upperArm, p.armR * 2);
        // Keep enough room for the upper arm at the widest biceps ring
        // when the 120 Hz camera follows the instanced athlete up close.
        const sleeveWidth = p.armR * 2.66;
        draw(
          "sleeves",
          i,
          arm,
          0,
          -p.upperArm * 0.21,
          0,
          sleeveWidth,
          p.upperArm * 0.635,
          sleeveWidth,
        );
        joint(fore, arm, 0, -p.upperArm, 0, left ? pose.elbowL : pose.elbowR);
        draw("forearms", i, fore, 0, -p.foreArm * 0.5, 0, p.armR * 2, p.foreArm, p.armR * 2);
        const handR = look.gloves ? p.handR * 1.25 : p.handR;
        draw(
          "hands",
          i,
          fore,
          0,
          -p.foreArm - handR * 0.48,
          handR * 0.1,
          handR * 1.64,
          handR * 2.8,
          handR * 1.2,
        );
        joint(
          thigh,
          hips,
          side * p.hipW * 0.36,
          -p.hipH * 0.4,
          0,
          left ? pose.legLPitch : pose.legRPitch,
          0,
          left ? pose.legLRoll : pose.legRRoll,
        );
        draw("thighs", i, thigh, 0, -p.thigh * 0.5, 0, p.legR * 2, p.thigh, p.legR * 2);
        joint(shin, thigh, 0, -p.thigh, 0, -(left ? pose.kneeL : pose.kneeR));
        draw("shins", i, shin, 0, -p.shin * 0.5, 0, p.legR * 2, p.shin, p.legR * 2);
        const selectedSock =
          look.sockHeight === "low"
            ? "socksLow"
            : look.sockHeight === "high"
              ? "socksHigh"
              : "socksMid";
        draw(selectedSock, i, shin, 0, 0, 0, p.legR * 2, p.shin, p.legR * 2);
        joint(ankle, shin, 0, -p.shin, 0, left ? pose.ankleL : pose.ankleR);
        draw("boots", i, ankle, 0, 0, 0, p.footH * 2, p.footH * 2, p.footLen);
        if (silhouettes) castLimbs(silhouettes, arm, fore, thigh, shin, ankle, p);
      }
      blob(index, rootX, rootZ, stanceSpread);
    }
    for (const batch of ALL_BATCHES) {
      const mesh = meshes[batch];
      if (!mesh) continue;
      if (mesh.count > 0) {
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
        mesh.instanceMatrix.needsUpdate = true;
      }
      mesh.visible = mesh.count > 0;
    }
  });
  return (
    <group ref={censusRef("playerLow")}>
      {ALL_BATCHES.map((name) => {
        const material =
          name === "shadow"
            ? materials.shadow
            : name === "torso"
              ? materials.torso
              : name === "boots"
                ? materials.boots
                : HAIR_BATCH_SET.has(name)
                  ? materials.hair
                  : SKIN_BATCH_SET.has(name)
                    ? materials.skin
                    : name === "hips"
                      ? materials.cloth
                      : materials.knit;
        const maxCount =
          name === "shadow" || !BODY_BATCH_SET.has(name) ? MAX_PLAYERS * 2 : MAX_PLAYERS;
        return (
          <instancedMesh
            key={name}
            visible={false}
            count={0}
            ref={meshRefs[name]}
            args={[geometries[name], material, maxCount]}
            frustumCulled={false}
            renderOrder={name === "shadow" ? 1 : OVER_SHADOWS}
          />
        );
      })}
      {silhouettes ? <primitive object={silhouettes} /> : null}
    </group>
  );
}
