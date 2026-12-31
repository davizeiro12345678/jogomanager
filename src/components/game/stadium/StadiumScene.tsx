import { AdaptiveEvents } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import { FrameProbe } from "../LazyFrameProbe";
import { useQualityPressure, useRuntimeSceneBudget } from "../runtime-budget-context";
import { MatchPlayers } from "../players/MatchPlayers";
import { PostFX } from "../post/LazyPostFX";
import type { GpuBackend } from "../renderer";
import { StadiumProps } from "./Props";
import { StadiumEnvironment } from "./StadiumEnvironment";
import { Ball } from "./StadiumBall";
import { stadiumMaterials } from "@/game/stadium-family";
import { sunwardEdge } from "@/game/stadium-structure";
import { venueProfile } from "@/game/venue-profile";
import { Stands } from "./StadiumStructure";
import { Pitch } from "./StadiumTurf";
import { Weather as WeatherParticles } from "./StadiumWeather";
import { AdBoards } from "./StadiumAds";
import { Floodlights } from "./StadiumFloodlights";
import { Scoreboard } from "./StadiumScoreboard";
import { onStaticBatchCommit } from "./static-batch-context";
import { AmbientLife } from "./AmbientLife";
import { Atmosphere } from "./Atmosphere";
import { BenchLife } from "./BenchLife";
import { CrowdReaction } from "./CrowdReaction";
import { PitchResponse } from "./PitchResponse";
import { SidelineLife } from "./SidelineLife";
import { Rig } from "./StadiumCameraRig";
import { SkyDome } from "./StadiumSky";
import { GoalFx } from "./StadiumGoalFx";
import { Officials } from "./StadiumOfficials";
import type { Quality } from "./quality";
import { stadiumFixtureKey } from "./stadium-cosmetics";
import { cameraOption, type CameraMode } from "@/game/camera-modes";
import type { SupporterMatchday } from "@/game/career-world-types";
import { MatchSurfaceProvider } from "@/game/graphics/surface-context";
import { colorClash, kitFor } from "@/game/kits";
import { captureGoalFocus, type GoalFocus } from "@/game/goal-choreography";
import type { GradeWeather } from "@/game/graphics/grade";
import { matchLighting } from "@/game/match-lighting";
import { warmupScenePrograms } from "@/game/graphics-warmup";
import { shadowMapSizeFor } from "@/game/graphics/shadow-map-budget";
import { matchLook, type Weather } from "@/game/matchday";
import type { SimView } from "@/game/sim-contracts";
import { useVisual } from "@/game/visual-settings";
import { honourMaterialEnvironment } from "@/game/graphics/material-environment";

export function StadiumScene({
  sim,
  mode,
  quality,
  look,
  shadows,
  backend,
  postIntensity,
  supporters,
  venueCapacity,
  adaptive,
  performance120 = false,
  measurementKey,
  suspended,
}: {
  sim: SimView;
  mode: CameraMode;
  quality: Quality;
  look: ReturnType<typeof matchLook>;
  shadows: boolean;
  backend: GpuBackend;
  postIntensity: number;
  venueCapacity?: number | undefined;
  supporters?: SupporterMatchday | undefined;
  adaptive: boolean;
  performance120?: boolean;
  measurementKey?: string;
  suspended?: boolean;
}) {
  const time = look.time;
  const budget = useRuntimeSceneBudget();
  const venue = venueProfile(sim.home.clubId, venueCapacity);
  const rings = Math.min(
    budget.propRings,
    Math.max(
      4,
      (quality === "alta" ? 14 : quality === "media" ? 9 : 5) +
        stadiumMaterials(venue.family).ringDelta,
    ),
    venue.family === "municipal" ? 6 : venue.family === "traditional" ? 9 : 16,
  );
  const covered = venue.roof === "total";
  const modelled = backend === "webgl2" && budget.geometry.modelledSeats;
  const sunEdge = useMemo(
    () => sunwardEdge(rings, covered, modelled, quality === "alta"),
    [rings, covered, modelled, quality],
  );
  const fixtureKey = stadiumFixtureKey(sim.home.clubId, sim.away.clubId);
  const pressure = useQualityPressure();
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  // O pós-processamento atual roda em WebGL2; no caminho WebGPU a imagem sai
  // direto do renderizador (tone mapping e exposição continuam ativos).
  const visual = useVisual();
  const fast = performance120;
  const postOn = visual.postFx && backend === "webgl2";

  useEffect(() => {
    const renderer = gl as unknown as {
      toneMappingExposure?: number;
      capabilities?: { getMaxAnisotropy?: () => number };
    };
    renderer.toneMappingExposure = time === "dia" ? 0.94 : time === "entardecer" ? 1.2 : 1.14;
    const maxAniso = renderer.capabilities?.getMaxAnisotropy?.() ?? 16;
    THREE.Texture.DEFAULT_ANISOTROPY = Math.min(
      Math.max(
        1,
        Math.round((quality === "alta" ? 16 : quality === "media" ? 8 : 4) * budget.textureScale),
      ),
      maxAniso,
    );
  }, [gl, time, quality, budget.textureScale]);

  useEffect(() => honourMaterialEnvironment(scene), [scene]);

  const goalPulse = useRef(0);
  const lastGoals = useRef(sim.stats.home.goals + sim.stats.away.goals);
  const goalFocus = useRef<GoalFocus | null>(null);
  const lastRestart = useRef(sim.restartCameraCut ?? 0);
  const [replay, setReplay] = useState(false);
  const [moment, setMoment] = useState<"match" | "replay" | "drama">("match");
  const momentRef = useRef<"match" | "replay" | "drama">("match");
  const [lensFocus] = useState(() => new THREE.Vector3());

  // Before every child: the camera rig reads this frame's ball, goal pulse and
  // restart, so a kickoff cuts instead of sweeping across the pitch.
  useFrame((_, dt) => {
    const interpolated = sim as SimView & { renderTick?: (now?: number) => void };
    interpolated.renderTick?.();
    // A staged restart is live play again: end the goal coverage so it can cut.
    const restart = sim.restartCameraCut ?? 0;
    if (restart !== lastRestart.current) {
      lastRestart.current = restart;
      goalPulse.current = 0;
      goalFocus.current = null;
    }
    const total = sim.stats.home.goals + sim.stats.away.goals;
    if (total !== lastGoals.current) {
      lastGoals.current = total;
      goalPulse.current = 1;
      goalFocus.current = captureGoalFocus(sim, total);
    }
    if (goalPulse.current > 0) {
      goalPulse.current = Math.max(0, goalPulse.current - dt * 0.22);
      if (goalPulse.current <= 0.01) goalFocus.current = null;
      // The celebration and its camera stay on the captured point; the scorer
      // in the simulation may already be running back.
      const subject = goalFocus.current ?? sim.ball;
      lensFocus.set(subject.x, 1, subject.z);
    }
    const r = goalPulse.current > 0.55;

    const m = goalPulse.current > 0.82 ? "drama" : r ? "replay" : "match";
    if (momentRef.current !== m) {
      momentRef.current = m;
      setMoment(m);
      setReplay(r);
    }
  }, -50);

  const awayClash = colorClash(sim.home.primary, sim.away.primary);
  const homeKit = useMemo(
    () => kitFor(sim.home.clubId, sim.home.primary, sim.home.secondary),
    [sim.home.clubId, sim.home.primary, sim.home.secondary],
  );
  const awayKit = useMemo(
    () => kitFor(sim.away.clubId, sim.away.primary, sim.away.secondary, awayClash),
    [sim.away.clubId, sim.away.primary, sim.away.secondary, awayClash],
  );

  const lighting = matchLighting(time, look.weather, quality === "baixa");
  const sunColor = lighting.keyColor;
  const shadowResolution = shadowMapSizeFor(quality, pressure);

  // Pre-warm hidden scene shader variants (grass chunks, rain splashes, sprint marks,
  // ball spray) asynchronously after frame 1 so closeups never stall mid-match.
  useEffect(() => {
    if (quality === "baixa") return undefined;
    const abort = new AbortController();
    const timer = setTimeout(() => {
      if (!abort.signal.aborted) void warmupScenePrograms(gl, scene, camera, abort.signal);
    }, 700);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [gl, scene, camera, quality, time, look.weather]);

  // Trigger static shadow map bake when static stadium batches commit or lighting/geometry changes.
  useEffect(() => {
    const renderer = gl as unknown as {
      shadowMap?: { autoUpdate?: boolean; needsUpdate?: boolean };
    };
    const bake = () => {
      if (!renderer.shadowMap) return;
      renderer.shadowMap.autoUpdate = false;
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    };
    bake();
    const raf = requestAnimationFrame(bake);
    const unsub = onStaticBatchCommit(bake);
    return () => {
      cancelAnimationFrame(raf);
      unsub();
    };
  }, [
    gl,
    invalidate,
    time,
    look.weather,
    shadows,
    budget.shadows,
    budget.propRings,
    shadowResolution,
    quality,
  ]);

  return (
    <>
      <color attach="background" args={[lighting.sky]} />
      {/* Profundidade por horário: de noite a névoa fecha antes e dá volume às luzes */}
      <fog attach="fog" args={[lighting.sky, lighting.fogNear, lighting.fogFar]} />
      <AdaptiveEvents />
      <FrameProbe
        quality={quality}
        adaptive={adaptive}
        {...(measurementKey === undefined ? {} : { measurementKey })}
        {...(suspended === undefined ? {} : { suspended })}
      />

      {/* IBL local (sem HDR remoto): reflexos coerentes em traves, bola e kits */}
      <StadiumEnvironment
        time={time}
        weather={look.weather}
        quality={quality}
        textureScale={budget.textureScale}
      />

      {/* The low profile has no IBL cube. Compensate with existing lights,
          keeping kit/grass readable without allocating environment targets. */}
      <ambientLight intensity={lighting.ambientIntensity} />
      <hemisphereLight
        intensity={lighting.hemiIntensity}
        groundColor={lighting.groundColor}
        color={lighting.hemiColor}
      />
      <directionalLight
        position={lighting.keyPosition}
        intensity={lighting.keyIntensity}
        color={sunColor}
        castShadow={shadows && budget.shadows}
        shadow-mapSize={[shadowResolution, shadowResolution]}
        shadow-intensity={lighting.shadowStrength}
        shadow-bias={-0.00014}
        shadow-normalBias={quality === "alta" ? 0.014 : 0.03}
        shadow-radius={quality === "alta" ? 2.4 : 1.2}
        shadow-camera-near={12}
        shadow-camera-far={165}
        shadow-camera-left={-52}
        shadow-camera-right={52}
        shadow-camera-top={38}
        shadow-camera-bottom={-38}
      />
      <directionalLight
        position={[-55, 48, -35]}
        intensity={lighting.fillIntensity}
        color={time === "entardecer" ? "#c9d2ee" : "#e5ecf2"}
      />
      {/* Contraluz de transmissão: recorta a silhueta dos atletas contra o gramado. */}
      <directionalLight
        position={time === "entardecer" ? [-58, 15, -48] : [0, 18, -55]}
        intensity={
          (time === "entardecer"
            ? 0.94
            : time === "noite" || look.weather === "chuva"
              ? 0.8
              : 0.42) * (quality === "alta" ? 1 : 0.82)
        }
        color={
          time === "entardecer" && look.weather !== "chuva" && look.weather !== "neve"
            ? "#ff8c42"
            : "#dcebff"
        }
      />

      <SkyDome time={time} weather={look.weather} fine={quality === "alta"} />
      <Pitch
        quality={quality}
        sim={sim}
        snow={look.weather === "neve"}
        wet={look.wet}
        mow={look.mow}
        lightVector={lighting.keyPosition}
        sunEdge={sunEdge}
        shadeStrength={lighting.standShade}
        night={time === "noite"}
        floodlightGlow={time === "noite" ? 1 : time === "entardecer" ? 0.35 : 0}
        goalPulse={goalPulse}
        goalColor={sim.home.primary}
        webgl2={backend === "webgl2"}
      />
      {/* Marcas localizadas de chute e escorregão em uma única malha. */}
      <PitchResponse
        sim={sim}
        quality={quality}
        snow={look.weather === "neve"}
        wet={look.wet}
        webgl2={backend === "webgl2"}
      />
      {quality !== "baixa" ? (
        <WeatherParticles
          weather={look.weather}
          wind={look.wind}
          windVector={sim.wind}
          quality={quality}
          density={budget.weatherDensity}
          fixtureKey={fixtureKey}
          webgl2={backend === "webgl2"}
        />
      ) : null}
      {quality !== "baixa" ? <Officials sim={sim} quality={quality} /> : null}
      <BenchLife sim={sim} quality={quality} goalPulse={goalPulse} />

      <AdBoards
        homeColor={sim.home.primary}
        awayColor={sim.away.primary}
        night={time === "noite"}
        goalPulse={goalPulse}
      />
      {/* Feixes volumétricos, poeira e brilho das lâmpadas (custo fixo e baixo) */}
      <Atmosphere
        time={time}
        quality={quality}
        weather={look.weather}
        webgl2={backend === "webgl2"}
        fixtureKey={fixtureKey}
      />
      {/* Static subtrees use their own immutable StaticBatch boundaries so
          dynamic crowds, flags, scoreboard and sideline flashes are never scanned. */}
      <Floodlights time={time} quality={quality} wet={look.wet} rings={rings} roof={venue.roof} />
      <Stands
        venue={venue}
        ringLimit={rings}
        sim={sim}
        homeColor={sim.home.primary}
        awayColor={sim.away.primary}
        quality={quality}
        goalPulse={goalPulse}
        night={time !== "dia"}
        time={time}
        weather={look.weather}
        wet={look.wet}
        supporters={supporters}
        webgl2={backend === "webgl2"}
      />
      {/* O que a arquibancada faz em cada lance: gol, chance, falta, protesto */}
      <StadiumProps
        rings={rings}
        quality={quality}
        homeColor={sim.home.primary}
        awayColor={sim.away.primary}
        sim={sim}
        night={time === "noite"}
        modelled={modelled}
      />
      <Scoreboard
        sim={sim}
        replay={replay}
        goalPulse={goalPulse}
        rings={rings}
        night={time === "noite"}
      />
      <SidelineLife sim={sim} goalPulse={goalPulse} fixtureKey={fixtureKey} />
      <CrowdReaction
        sim={sim}
        quality={quality}
        night={time === "noite"}
        color={sim.home.primary}
        supporters={supporters}
        fixtureKey={fixtureKey}
      />
      {quality !== "baixa" ? <AmbientLife time={time} /> : null}
      <Ball
        sim={sim}
        quality={quality}
        hiVis={look.hiVisBall}
        wet={look.wet}
        night={time === "noite"}
      />
      <MatchSurfaceProvider
        sim={sim}
        weather={surfaceWeather(look.weather)}
        quality={quality}
        intensity={time === "noite" ? 1.1 : 1}
      >
        <MatchPlayers
          highRefresh={fast}
          sim={sim}
          homeKit={homeKit}
          awayKit={awayKit}
          goalPulse={goalPulse}
          goalFocus={goalFocus}
          quality={quality}
          mode={mode}
          replay={replay}
          budget={budget}
          lightPosition={lighting.keyPosition}
          time={time}
          weather={look.weather}
          sunEdge={sunEdge}
          webgl2={backend === "webgl2"}
        />
      </MatchSurfaceProvider>
      <GoalFx
        goalPulse={goalPulse}
        quality={quality}
        density={budget.goalFxDensity}
        fixtureKey={fixtureKey}
      />
      <Rig sim={sim} mode={mode} goalPulse={goalPulse} goalFocus={goalFocus} />
      <PostFX
        grading={
          postOn
            ? { time, weather: GRADE_WEATHER[surfaceWeather(look.weather)], moment }
            : undefined
        }
        quality={
          !postOn || budget.post === "off"
            ? "baixa"
            : fast
              ? "media"
              : budget.post === "cinema"
                ? "alta"
                : pressure >= 6
                  ? "media"
                  : quality
        }
        replay={replay}
        moment={moment}
        time={time}
        intensity={postIntensity}
        cinematic={cameraOption(mode).cinematicTreatment}
        // Never by moment: a new sample count rebuilds the occlusion on the goal.
        liveDirector={mode === "director"}
        focusTarget={lensFocus}
      />
    </>
  );
}

/**
 * Clima do jogo (`matchday.ts`: seco, molhado, chuva, neve) convertido para o
 * vocabulário da correção de cor e da superfície dos atletas.
 */
type SurfaceWeatherName = "limpo" | "nublado" | "chuva" | "neve";

const WEATHER_ALIAS: Record<Weather, SurfaceWeatherName> = {
  seco: "limpo",
  molhado: "nublado",
  chuva: "chuva",
  neve: "neve",
};

const GRADE_WEATHER: Record<SurfaceWeatherName, GradeWeather> = {
  limpo: "limpo",
  nublado: "nublado",
  chuva: "chuva",
  neve: "neve",
};

function surfaceWeather(weather: Weather): SurfaceWeatherName {
  return WEATHER_ALIAS[weather] ?? "limpo";
}
