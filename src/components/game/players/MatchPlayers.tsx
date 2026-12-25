import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { CameraMode } from "@/game/camera-modes";
import { allocateHeroes, HERO_MESH_COST, MATCH_HERO_MESH_COST } from "@/game/draw-budget";
import { denseMatchRig, legacyMatchRigRequested } from "@/game/match-rig-detail";
import { createNonHeroDrawCounter } from "@/game/scene-census";
import { HeroSelectionBuffer, stageHeroMembership, heroPriorityScore } from "@/game/hero-selection";
import { isCoarsePointer } from "@/game/device";
import type { TimeOfDay, Weather } from "@/game/matchday";
import type { RuntimeSceneBudget } from "@/game/runtime-scene-budget";
import type { SimView } from "@/game/sim";
import { goalPresentationFor, type GoalFocusRef } from "@/game/goal-choreography";
import { gkKitFor, type Kit } from "@/game/kits";
import { reportSilent } from "@/lib/silent-errors";
import { hasPendingStaticBatches } from "../stadium/static-batch-context";
import { LowPlayers } from "./LowPlayers";
import { createMatchRigPool } from "@/game/match-rig-pool";
import type { SunwardEdge } from "@/game/stadium-structure";
import { setStandShade } from "@/game/stand-shade-setup";

/** Full articulated geometry is mounted only for visible, nearby athletes.
 * Distant athletes share the existing instance batches; the pitch shadows of both
 * are drawn by LowPlayers.
 *
 * Quantos atletas ganham o rig completo não é um número fixo: o custo por herói
 * é conhecido (`HERO_MESH_COST`) e o teto de desenhos do tier também, então a
 * quantidade é derivada do que sobrou depois dos subsistemos medidos. Subir
 * heróis sem essa conta foi o que estourou o orçamento de Alta no passado. */
const NO_DETAILED_RIGS: ReadonlySet<string> = new Set();

export function MatchPlayers({
  sim,
  homeKit,
  awayKit,
  goalPulse,
  goalFocus,
  quality,
  mode,
  replay,
  budget,
  lightPosition,
  time,
  weather = "seco",
  sunEdge,
  webgl2 = true,
  highRefresh = false,
}: {
  sim: SimView;
  homeKit: Kit;
  awayKit: Kit;
  goalPulse: React.MutableRefObject<number>;
  goalFocus: GoalFocusRef;
  quality: "alta" | "media" | "baixa";
  mode: CameraMode;
  replay: boolean;
  budget: Pick<
    RuntimeSceneBudget,
    "heroPlayers" | "replayHeroPlayers" | "tier" | "maxDrawCalls" | "geometry"
  >;
  lightPosition?: readonly [number, number, number] | undefined;
  time?: TimeOfDay;
  weather?: Weather;
  sunEdge?: SunwardEdge;
  webgl2?: boolean;
  highRefresh?: boolean;
}) {
  const [near, setNear] = useState<ReadonlySet<string>>(new Set());
  const [ready, setReady] = useState<ReadonlySet<string>>(new Set());
  const readiness = useMemo(() => new Map<string, (value: boolean) => void>(), []);
  const excluded = useMemo(() => new Set([...near].filter((id) => ready.has(id))), [near, ready]);
  const onReadyFor = (id: string) => {
    let callback = readiness.get(id);
    if (!callback) {
      callback = (value) =>
        setReady((previous) => {
          if (previous.has(id) === value) return previous;
          const next = new Set(previous);
          if (value) next.add(id);
          else next.delete(id);
          return next;
        });
      readiness.set(id, callback);
    }
    return callback;
  };
  const [dense, setDense] = useState<ReadonlySet<string>>(new Set());
  // Pressure may lower the geometry budget during a match. Keep the first
  // answer, because a new pool would rebuild every athlete at the worst time.
  const [desktopRoster] = useState(budget.geometry.detail === "ultra");
  const retainRoster = highRefresh || desktopRoster;
  const poolLifecycle = useMemo(
    () => ({ cycle: 0, pool: createMatchRigPool(retainRoster) }),
    [retainRoster],
  );
  const rigPool = poolLifecycle.pool;
  // Phones and the low profile keep the round blob: no extra render target.
  const pitchLight = useMemo(
    () =>
      time && webgl2 && quality !== "baixa" && !isCoarsePointer() ? { time, weather } : undefined,
    [time, weather, webgl2, quality],
  );
  // The grass of the low profile has no shade of the stands to agree with.
  const shadeEdge = quality === "baixa" ? undefined : sunEdge;
  useEffect(() => {
    setStandShade(shadeEdge, time, weather);
    return () => setStandShade();
  }, [shadeEdge, time, weather]);
  const [prepared, setPrepared] = useState<ReadonlySet<string>>(new Set());
  const rememberRig = useMemo(
    () => (id: string) =>
      setPrepared((previous) => (previous.has(id) ? previous : new Set(previous).add(id))),
    [],
  );
  const promotions = useRef(0);
  useEffect(() => {
    const cycle = ++poolLifecycle.cycle;
    return () => {
      // StrictMode re-runs effects in the same turn. A real scene exit closes
      // the pool after child leases detach; a replayed setup cancels this close.
      queueMicrotask(() => {
        if (poolLifecycle.cycle === cycle) rigPool.dispose();
      });
    };
  }, [rigPool, poolLifecycle]);
  // Do not fetch the articulated geometry, skinning, IK, textures and clips
  // until a tier with hero budget mounts in a non-wide camera mode.
  const [DetailedRig, setDetailedRig] = useState<
    (typeof import("./PlayerRig"))["PlayerRig"] | null
  >(null);
  const wideCamera = mode === "tactical" || mode === "skycam" || mode === "fan";
  const heroesEnabled =
    quality !== "baixa" &&
    !wideCamera &&
    (replay ? budget.replayHeroPlayers : budget.heroPlayers) > 0;
  // Prepare a single off-scene skeleton per idle acquisition while the scene
  // starts. Do not start a roster rebuild after a mid-match camera change.
  const [startup, setStartup] = useState(true);
  useEffect(() => {
    if (!DetailedRig || !retainRoster) return;
    // Idle slices need longer than one blocking build, and cost no frames.
    const timeout = setTimeout(() => setStartup(false), 20_000);
    return () => clearTimeout(timeout);
  }, [DetailedRig, retainRoster]);
  const preloading = retainRoster && quality === "alta" && heroesEnabled && !replay;
  const standby =
    preloading && startup
      ? sim.players.find((p) => !p.sentOff && !near.has(p.id) && !prepared.has(p.id))
      : undefined;
  useEffect(() => {
    if ((!heroesEnabled && near.size === 0) || quality === "baixa" || DetailedRig) return;
    let mounted = true;
    void import("./PlayerRig")
      .then(({ PlayerRig }) => {
        if (mounted) setDetailedRig(() => PlayerRig);
      })
      .catch((error: unknown) => {
        // Instanced players continue to render if a lazy chunk is unavailable.
        reportSilent("match.player-rig.chunk", error, { classification: "degradation" });
      });
    return () => {
      mounted = false;
    };
  }, [DetailedRig, heroesEnabled, near.size, quality]);

  const legacyTopology = useMemo(
    () =>
      typeof location !== "undefined" &&
      legacyMatchRigRequested(location.pathname, location.search),
    [],
  );
  const [heroLimit, setHeroLimit] = useState(() =>
    quality === "baixa" ? 0 : replay ? budget.replayHeroPlayers : budget.heroPlayers,
  );
  const timer = useRef(0);
  const firstDraw = useRef(false);
  // First headroom probe fires after 0.5s (fast mobile protection), then every 1.5s.
  const drawTimer = useRef(1.0);
  const direction = useMemo(() => new THREE.Vector3(), []);
  const visibility = useMemo(
    () => ({
      matrix: new THREE.Matrix4(),
      frustum: new THREE.Frustum(),
      bounds: new THREE.Sphere(new THREE.Vector3(), 1.5),
    }),
    [],
  );
  const selection = useMemo(() => new HeroSelectionBuffer(), []);
  const denseCandidates = useMemo(() => new Set<string>(), []);
  const countNonHeroDraws = useMemo(createNonHeroDrawCounter, []);
  const homeGkKit = useMemo(() => gkKitFor(sim.home.clubId), [sim.home.clubId]);
  const awayGkKit = useMemo(() => gkKitFor(sim.away.clubId), [sim.away.clubId]);
  // histerese para subir heróis: só aumenta depois de 3 amostras seguidas
  const headroom = useRef(0);

  useFrame(({ camera, scene, gl }, dt) => {
    // Let the instanced team complete one draw before mounting detailed rigs.
    if (!firstDraw.current) {
      firstDraw.current = true;
      return;
    }
    // Wait until staggered StaticBatch commits settle before probing headroom,
    // otherwise unbatched stadium/crowd meshes look over-budget and demote heroes.
    if (!hasPendingStaticBatches()) {
      drawTimer.current += dt;
      if (drawTimer.current >= 1.5) {
        drawTimer.current = 0;
        const base =
          quality === "baixa" ? 0 : replay ? budget.replayHeroPlayers : budget.heroPlayers;
        if (base > 0) {
          const maxDraws = budget.maxDrawCalls;
          // Renderer counters can be reset by post-processing or FrameProbe.
          // Measure actual non-player surfaces instead of treating zero as headroom.
          const shadowsActive =
            (gl as { shadowMap?: { enabled?: boolean } } | undefined)?.shadowMap?.enabled ??
            quality === "alta";
          const otherDraws = countNonHeroDraws(scene, shadowsActive);
          // A detailed rig is optional; its athlete remains in LowPlayers when
          // there is no room. A forced minimum defeated the measured ceiling.
          // Alta/Cinema match rigs do not cast shadow-map passes (MATCH_HERO_MESH_COST);
          // Media retains the conservative HERO_MESH_COST for mobile headroom.
          const heroCost = quality === "alta" ? MATCH_HERO_MESH_COST : HERO_MESH_COST;
          const wanted = allocateHeroes(maxDraws, otherDraws, base, 0, heroCost).count;
          if (wanted < heroLimit) {
            headroom.current = 0;
            setHeroLimit(wanted);
          } else if (wanted > heroLimit) {
            headroom.current += 1;
            if (headroom.current >= 3) {
              headroom.current = 0;
              setHeroLimit(Math.min(wanted, base));
            }
          } else {
            headroom.current = 0;
          }
        } else if (heroLimit !== 0) {
          headroom.current = 0;
          setHeroLimit(0);
        }
      }
    }

    timer.current += dt;
    if (timer.current < 0.12) return;
    timer.current = 0;
    selection.reset();
    denseCandidates.clear();
    const wideMode = mode === "tactical" || mode === "skycam" || mode === "fan";
    const maxDetailed =
      quality === "baixa" || wideMode
        ? 0
        : Math.min(heroLimit, replay ? budget.replayHeroPlayers : budget.heroPlayers);

    if (maxDetailed > 0) {
      visibility.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      visibility.frustum.setFromProjectionMatrix(visibility.matrix);
      camera.getWorldDirection(direction);
      const perspective = camera as THREE.PerspectiveCamera;
      const lens = perspective.isPerspectiveCamera
        ? 1 / Math.tan(THREE.MathUtils.degToRad(perspective.fov * 0.5))
        : 1;
      for (let index = 0; index < sim.players.length; index += 1) {
        const player = sim.players[index]!;
        if (player.sentOff) continue;
        const presentation = goalPresentationFor(player, goalFocus.current, goalPulse.current);
        visibility.bounds.center.set(
          presentation?.rootX ?? player.x,
          1.05,
          presentation?.rootZ ?? player.z,
        );
        if (!visibility.frustum.intersectsSphere(visibility.bounds)) continue;
        const dx = (presentation?.rootX ?? player.x) - camera.position.x;
        const dy = 1.05 - camera.position.y;
        const dz = (presentation?.rootZ ?? player.z) - camera.position.z;
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const inFront = direction.x * dx + direction.y * dy + direction.z * dz > distance * 0.1;
        // Approximate vertical screen coverage. This follows the current lens
        // and retains a small hysteresis for an athlete already promoted.
        const coverage = inFront ? (1.78 * lens) / Math.max(1, distance) : 0;
        // Reserve skinned rigs for actual close shots in the high refresh profile.
        // Wide shots keep all 22 athletes in the instanced passes during possession changes.
        if (
          highRefresh &&
          !replay &&
          goalPulse.current <= 0.01 &&
          coverage < (near.has(player.id) ? 0.16 : mode === "player" ? 0.22 : 0.32)
        )
          continue;
        if (denseMatchRig(coverage, dense.has(player.id))) denseCandidates.add(player.id);
        const progress = player.actionDur > 0 ? 1 - player.actionT / player.actionDur : 0;
        const actionLive = player.actionT > 0;
        const priority = heroPriorityScore(coverage, {
          retained: near.has(player.id),
          ballHolder: sim.ball.holder === player.id,
          contact:
            actionLive &&
            progress >= 0.2 &&
            progress <= 0.8 &&
            /^(pass|shoot|shot|cross|tackle|header|volley|trap|dribble)/.test(player.action ?? ""),
          keeperSave:
            actionLive &&
            player.pos === "GK" &&
            /^(dive|save|catch|punch|claim)/.test(player.action ?? ""),
          scorer: goalPulse.current > 0.01 && player.id === goalFocus.current?.scorerId,
        });
        if (priority !== null) selection.add(index, priority, maxDetailed);
      }
    }
    let changed = selection.count !== near.size;
    for (let index = 0; index < selection.count && !changed; index += 1)
      changed = !near.has(sim.players[selection.indices[index]!]!.id);
    let promotedThisTick = false;
    // Allocate a React snapshot only when membership really changes.
    if (changed) {
      const desired: string[] = [];
      for (let index = 0; index < selection.count; index += 1)
        desired.push(sim.players[selection.indices[index]!]!.id);
      const maxAdds =
        replay || (!highRefresh && (mode === "player" || mode === "director")) ? 2 : 1;
      const staged = stageHeroMembership(near, desired, maxAdds);
      setNear(staged);
      for (const id of staged) {
        if (!near.has(id)) {
          promotions.current += 1;
          promotedThisTick = true;
        }
      }
      if (promotions.current >= Math.max(1, budget.heroPlayers)) {
        promotions.current = 0;
        rigPool.advanceCycle();
      }
    }
    // Defer dense-topology reconciliation by one selection tick whenever a new
    // hero rig was just promoted, preventing double React/GPU work on camera cuts.
    if (promotedThisTick) return;
    // Only mounted heroes can consume dense geometry. Changes to offscreen
    // or unselected candidates must not reconcile the player tree.
    for (const id of denseCandidates) {
      let selected = false;
      for (let index = 0; index < selection.count; index++)
        if (sim.players[selection.indices[index]!]!.id === id) selected = true;
      if (!selected) denseCandidates.delete(id);
    }
    let denseChanged = denseCandidates.size !== dense.size;
    if (!denseChanged)
      for (const id of denseCandidates)
        if (!dense.has(id)) {
          denseChanged = true;
          break;
        }
    if (denseChanged) setDense(new Set(denseCandidates));
  });
  return (
    <group userData={{ matchRigPool: rigPool }}>
      <LowPlayers
        shirtPrints={quality !== "baixa"}
        compactGeometry={quality !== "alta"}
        ultraGeometry={desktopRoster}
        sim={sim}
        homeKit={homeKit}
        awayKit={awayKit}
        homeGkKit={homeGkKit}
        awayGkKit={awayGkKit}
        goalPulse={goalPulse}
        goalFocus={goalFocus}
        excluded={DetailedRig ? excluded : NO_DETAILED_RIGS}
        simplified={quality === "baixa"}
        lightPosition={lightPosition}
        pitchLight={pitchLight}
        webgl2={webgl2}
      />
      {DetailedRig &&
        sim.players
          .filter(
            (player) =>
              !player.sentOff && quality !== "baixa" && (near.has(player.id) || player === standby),
          )
          .map((player) => (
            <DetailedRig
              key={player.id}
              player={player}
              sim={sim}
              kit={
                player.pos === "GK"
                  ? player.side === "home"
                    ? homeGkKit
                    : awayGkKit
                  : player.side === "home"
                    ? homeKit
                    : awayKit
              }
              goalPulse={goalPulse}
              goalFocus={goalFocus}
              quality={quality}
              denseGeometry={legacyTopology || dense.has(player.id)}
              matchTopology={!legacyTopology}
              rigPool={rigPool}
              prepareOnly={player === standby}
              onPrepared={preloading ? rememberRig : undefined}
              onReady={onReadyFor(player.id)}
            />
          ))}
    </group>
  );
}
