import { highRefreshBudget } from "@/game/high-refresh";
import { RuntimeBudget } from "@/components/game/RuntimeBudget";
import { MobileFramebufferBudget } from "./MobileFramebufferBudget";
import {
  QualityPressure,
  RuntimeSceneBudgetContext,
} from "@/components/game/runtime-budget-context";
import { GRAPHICS_PROFILES } from "@/game/contracts/graphics-profile";
import { resolveRuntimeSceneBudget, sharedChipPixelRatio } from "@/game/runtime-scene-budget";

import { Canvas } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FirstMatchFrame } from "./FirstMatchFrame";
import { GraphicsBoundary } from "./GraphicsBoundary";
import { MatchPitchFallback } from "./MatchMinimap";
import { CanvasLifecycle } from "./CanvasLifecycle";
import type { CanvasStatus } from "./canvas-lifecycle";
import { CompressedTextures, PausedCameraFrames } from "./stadium/StadiumDemandFrames";
import { createWebGPURenderer, detectWebGPU, webgpuEnabled, type GpuBackend } from "./renderer";
import type { CameraMode } from "@/game/camera-modes";
import { dprFor, hasIntegratedGpu, isCoarsePointer } from "@/game/device";
import type { SupporterMatchday } from "@/game/career-world-types";
import { matchLook } from "@/game/matchday";
import type { SimView } from "@/game/sim-contracts";
import { FIELD_Z } from "@/game/sim-rules";
import { useResolvedVisual } from "@/game/visual-settings";
import { FpsMeter, type FpsSample } from "./stadium/StadiumFpsMeter";
import { RenderedFrameBridge } from "./stadium/RenderedFrameBridge";
import type { RenderedFrameSample } from "./graphics-probe";
import type { FpsMeasurementContext } from "@/game/fps-meter";
import { rendererMetadata } from "@/game/graphics-renderer-metadata";
import { whenFramesSettle } from "./stadium/settled-frames";
import { StadiumScene } from "./stadium/StadiumScene";
import { preloadPostFX } from "./post/preload-postfx";
import { MatchLoading, MatchRendererStatus } from "./MatchLoading";
import type { Performance120State } from "@/game/performance-120-governor";

const INITIAL_PERF_120: Performance120State = {
  stage: 0,
  scale3d: 1,
  bloomScale: 1,
  particlesScale: 1,
  cpuPressure: 0,
  shadows: true,
  cpuBound: false,
  displayLimited: false,
  displayHz: null,
  atFloor: false,
};

export type { CameraMode } from "@/game/camera-modes";
import type { Quality } from "./stadium/quality";
export type { Quality };
const SHADOW_SETTINGS = { type: THREE.PCFShadowMap };

const FpsHud = memo(function FpsHud({
  subscribe,
  measurementKey,
  scale3dLabel,
}: {
  subscribe: (listener: (sample: FpsSample) => void) => () => void;
  measurementKey: string;
  scale3dLabel?: string;
}) {
  const [fps, setFps] = useState<FpsSample | null>(null);
  useEffect(() => subscribe((sample) => setFps(sample)), [subscribe]);
  if (!fps || fps.measurementKey !== measurementKey) return null;
  return (
    <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-black/55 px-2 py-1 font-mono text-xs leading-tight text-white/85">
      <span className="text-white">{Math.round(fps.fps)} fps</span>
      <span className="ml-2 text-white/60">med {Math.round(fps.avg)}</span>
      <span className="ml-2 text-white/60">p95 {fps.p95FrameMs.toFixed(1)} ms</span>
      <span className="ml-2 text-white/60">1% {Math.round(fps.onePercentLow)}</span>
      <span className="ml-2 text-white/60">{fps.frameMs.toFixed(1)} ms</span>
      <span className="ml-2 uppercase text-white/60">{fps.backend}</span>
      {scale3dLabel ? <span className="ml-2 text-success">{scale3dLabel}</span> : null}
      <span className="ml-2 text-white/60">{fps.triangles.toLocaleString("pt-BR")} tri</span>
      <span className="ml-2 text-white/60">{fps.drawCalls} draws</span>
      {fps.memoryMb ? <span className="ml-2 text-white/60">{fps.memoryMb} MB</span> : null}
    </div>
  );
});

function Stadium3DImpl({
  sim,
  mode,
  quality: deviceQuality,
  pixelRatio,
  supporters,
  venueCapacity,
  paused = false,
  showStartupOverlay = false,
  onFirstFrame,
  onRenderedFrame,
  measurementKey,
  frameTick,
}: {
  sim: SimView;
  mode: CameraMode;
  quality: Quality;
  pixelRatio?: number;
  paused?: boolean;
  showStartupOverlay?: boolean;
  venueCapacity?: number | undefined;
  supporters?: SupporterMatchday | undefined;
  onFirstFrame?: (() => void) | undefined;
  onRenderedFrame?:
    ((frame: RenderedFrameSample, context: FpsMeasurementContext) => void) | undefined;
  measurementKey?: string;
  frameTick?: number | undefined;
}) {
  const vis = useResolvedVisual(sim.home.clubId);
  const startedAt = useRef(performance.now());
  // Escolha do jogador em /visual manda; "auto" segue a detecção do aparelho.
  // Cinema usa a geometria alta e amplia seletivamente resolução/efeitos sem
  // duplicar toda a árvore 3D nem quebrar configurações antigas.
  const quality: Quality =
    vis.quality === "auto" ? deviceQuality : vis.quality === "cinema" ? "alta" : vis.quality;
  const baseLook = useMemo(
    () => matchLook(sim.home.clubId, sim.away.clubId),
    [sim.home.clubId, sim.away.clubId],
  );
  // o clima físico manda no visual: chuva do sim molha a cena, calor seca.
  // Com céu limpo, vale o visual do clube/jogador. O vento é sempre o da
  // partida (bandeiras, grama e chuva inclinada acompanham a física).
  const simWeather = sim.weather;
  const simWind = sim.wind?.strength01;
  const look = useMemo(() => {
    const live = { ...baseLook, wind: simWind ?? baseLook.wind };
    if (simWeather === "rain")
      return { ...live, weather: "chuva" as const, wet: Math.max(live.wet, 0.75) };
    if (simWeather === "heat")
      return { ...live, weather: "seco" as const, wet: Math.min(live.wet, 0.15) };
    return live;
  }, [baseLook, simWeather, simWind]);

  // Em segundo plano o desenho 3D é suspenso para poupar bateria no celular.
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const onVis = () => setVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  /**
   * Qualidade adaptativa: mede o ritmo real dos quadros e desce um degrau
   * (resolução, pós-processamento e torcida antes de tudo) quando a partida
   * fica pesada; volta a subir só depois de um bom tempo estável.
   */
  const eff = quality;
  const [pressure, setPressure] = useState(0);
  const [perf120State, setPerf120State] = useState<Performance120State>(INITIAL_PERF_120);
  const sceneTier = vis.quality === "cinema" ? "cinema" : quality;
  // A quality picked by hand keeps its resolution and its full effects; only the
  // automatic one is trimmed.
  const [sharedGpu] = useState(hasIntegratedGpu);
  const lean = sharedGpu && vis.quality === "auto";
  const isPerf120 =
    pixelRatio === undefined &&
    vis.frameTarget === 120 &&
    !isCoarsePointer() &&
    sceneTier === "alta";
  const sceneBudget = useMemo(
    () =>
      isPerf120
        ? highRefreshBudget(perf120State, mode)
        : resolveRuntimeSceneBudget(sceneTier, pressure, isCoarsePointer(), lean),
    [sceneTier, pressure, isPerf120, perf120State, mode, lean],
  );

  // Sombras: preferência explícita do jogador vence a decisão automática.
  const shadowsOn =
    (vis.shadows === "auto" ? eff === "alta" : vis.shadows === "ligadas") &&
    (!isPerf120 || perf120State.shadows);
  // Escala de resolução escolhida em /visual, aplicada uma única vez no 3D.
  // No perfil 120, usa exclusivamente a faixa 80%–100% sem multiplicar reduções legadas.
  const dpr = useMemo(() => {
    if (isPerf120) {
      return Math.max(0.8, Math.min(1, perf120State.scale3d));
    }
    const base = dprFor(eff);
    if (lean && eff !== "baixa") {
      const wanted = Array.isArray(base) ? base[1] : base;
      return sharedChipPixelRatio(wanted * vis.resolutionScale, sceneBudget.resolutionScale);
    }
    const s = vis.resolutionScale * sceneBudget.resolutionScale;
    const cap = GRAPHICS_PROFILES[sceneTier].maxPixelRatio;
    return Array.isArray(base)
      ? ([Math.min(cap, base[0] * s), Math.min(cap, base[1] * s)] as [number, number])
      : Math.min(cap, base * s);
  }, [
    isPerf120,
    perf120State.scale3d,
    eff,
    vis.resolutionScale,
    sceneBudget.resolutionScale,
    sceneTier,
    lean,
  ]);

  // Explicit DPR is a fixed physical capture request (the isolated graphics benchmark);
  // regular matches still obey the quality and device caps computed above.
  const requestedDpr = pixelRatio === undefined ? dpr : Math.min(2, Math.max(0.6, pixelRatio));
  const renderMeasurementKey = useMemo(
    () =>
      JSON.stringify({
        match: measurementKey ?? `${sim.home.clubId}:${sim.away.clubId}`,
        quality: sceneTier,
        camera: mode,
        look,
        adaptive: vis.adaptive,
        pressure: isPerf120 ? "120" : pressure,
        resolutionScale: vis.resolutionScale,
        shadows: isPerf120 ? vis.shadows : shadowsOn,
        postFx: vis.postFx,
        postIntensity: vis.postIntensity,
        textureDetail: vis.textureDetail,
        playerDetail: vis.playerDetail,
        particles: vis.particles,
        grassDensity: vis.grassDensity,
        crowdDensity: vis.crowdDensity,
      }),
    [
      measurementKey,
      sim.home.clubId,
      sim.away.clubId,
      sceneTier,
      mode,
      look,
      vis.adaptive,
      pressure,
      isPerf120,
      vis.shadows,
      vis.resolutionScale,
      shadowsOn,
      vis.postFx,
      vis.postIntensity,
      vis.textureDetail,
      vis.playerDetail,
      vis.particles,
      vis.grassDensity,
      vis.crowdDensity,
    ],
  );
  const measurementContext = useMemo<FpsMeasurementContext>(
    () => ({
      key: renderMeasurementKey,
      phase: "match",
      quality: sceneTier,
      camera: mode,
    }),
    [renderMeasurementKey, sceneTier, mode],
  );
  const fpsChannel = useMemo(() => {
    const listeners = new Set<(sample: FpsSample) => void>();
    return {
      subscribe: (listener: (sample: FpsSample) => void) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      publish: (sample: FpsSample) => {
        for (const listener of listeners) listener(sample);
      },
    };
  }, []);
  const measurementKeyRef = useRef(renderMeasurementKey);
  measurementKeyRef.current = renderMeasurementKey;
  const onFpsSample = useMemo(
    () => (sample: FpsSample) =>
      fpsChannel.publish({ ...sample, measurementKey: measurementKeyRef.current }),
    [fpsChannel],
  );

  // Backend gráfico: WebGPU quando o aparelho suporta, senão WebGL2.
  // A detecção acontece uma vez, antes de montar o palco, para não recriar
  // o contexto (e perder todas as texturas) no meio da partida.
  const [backend, setBackend] = useState<GpuBackend | null>(null);
  const [canvasStatus, setCanvasStatus] = useState<CanvasStatus>("loading");
  const rendererReady = canvasStatus === "ready";
  const [drawnBackend, setDrawnBackend] = useState<GpuBackend | null>(null);
  const uncovering = useRef<(() => void) | undefined>(undefined);
  useEffect(() => () => uncovering.current?.(), []);
  useLayoutEffect(() => {
    let alive = true;
    // Fast path: WebGL2 is the stable default, so resolve it before paint.
    // Waiting for a redundant capability promise delays the first Canvas
    // mount. The initial SSR markup still matches the client placeholder.
    if (!webgpuEnabled()) {
      setBackend("webgl2");
      return () => {
        alive = false;
      };
    }
    void detectWebGPU().then((ok) => {
      if (alive) setBackend(ok ? "webgpu" : "webgl2");
    });
    return () => {
      alive = false;
    };
  }, []);

  const glProp = useMemo(() => {
    const base = {
      antialias: eff === "media" && (!vis.postFx || backend === "webgpu" || isCoarsePointer()),
      powerPreference: "high-performance" as const,
      stencil: false,
    };
    if (backend !== "webgpu") return base;
    return async (props: Record<string, unknown>) => {
      const renderer = await createWebGPURenderer({ ...props, ...base }, () =>
        setBackend("webgl2"),
      );

      if (renderer) return renderer as never;
      // Adaptador sumiu entre a detecção e a criação: volta para WebGL2.
      setBackend("webgl2");
      const { WebGLRenderer } = THREE;
      return new WebGLRenderer({ ...(props as object), ...base }) as never;
    };
  }, [backend, eff, vis.postFx]);

  useEffect(() => {
    if (vis.postFx && (!lean || eff === "media") && eff !== "baixa" && backend === "webgl2")
      preloadPostFX();
  }, [vis.postFx, eff, backend, lean]);

  if (!backend)
    return (
      <div
        role="status"
        className="flex h-full min-h-64 w-full items-center justify-center gap-3 bg-background text-sm text-muted-foreground"
      >
        <span
          className="h-5 w-5 motion-safe:animate-spin rounded-full border-2 border-primary border-t-transparent"
          aria-hidden
        />
        <MatchRendererStatus phase="starting3D" />
      </div>
    );

  return (
    <div
      className="relative h-full w-full"
      data-render-profile={isPerf120 ? "performance120" : sceneTier}
      data-render-stage={isPerf120 ? perf120State.stage : pressure}
      data-render-scale={sceneBudget.resolutionScale}
      data-supporter-climate={supporters?.climate}
      data-supporter-occupancy={supporters?.occupancy.toFixed(3)}
    >
      <GraphicsBoundary
        fallback={(retry) => (
          <MatchPitchFallback
            view={sim}
            paused={paused}
            onRetry={() => {
              // The new canvas starts empty, so it needs its loading state again.
              setDrawnBackend(null);
              retry();
            }}
          />
        )}
      >
        <Canvas
          key={backend}
          shadows={shadowsOn ? SHADOW_SETTINGS : false}
          frameloop={visible && !paused ? "always" : "demand"}
          dpr={requestedDpr}
          camera={{ position: [0, 46, FIELD_Z + 44], fov: 42 }}
          gl={glProp}
          performance={{ min: 0.5 }}
          fallback={
            <div
              role={rendererReady ? undefined : "status"}
              aria-hidden={rendererReady || undefined}
              className="flex h-full min-h-64 items-center justify-center px-6 text-center text-sm text-muted-foreground"
            >
              {/* Canvas fallback text is exposed to assistive technology even
                  while the WebGL context is healthy and awaiting its first draw. */}
              <MatchRendererStatus phase={canvasStatus === "lost" ? "failed3D" : "starting3D"} />
            </div>
          }
          onCreated={({ gl }) => {
            const r = gl as unknown as {
              toneMapping: THREE.ToneMapping;
              toneMappingExposure: number;
              outputColorSpace: string;
              debug?: { checkShaderErrors?: boolean };
              shadowMap?: {
                type?: THREE.ShadowMapType;
                autoUpdate?: boolean;
                needsUpdate?: boolean;
              };
              capabilities?: { getMaxAnisotropy?: () => number };
            };
            // Asked while the driver has nothing to do: later it answers at the end of its queue.
            rendererMetadata(gl);
            if (!import.meta.env.DEV && r.debug) {
              r.debug.checkShaderErrors = false;
            }
            r.toneMapping = THREE.ACESFilmicToneMapping;
            r.toneMappingExposure =
              look.time === "dia" ? 0.9 : look.time === "entardecer" ? 1.16 : 1.1;
            r.outputColorSpace = THREE.SRGBColorSpace;
            // borda de sombra suave só na qualidade alta: o filtro extra custa
            // pouco lá e é o que mais aproxima a imagem de uma transmissão
            if (r.shadowMap) {
              r.shadowMap.type = THREE.PCFShadowMap;
              // Static shadow map bake: all live shadow casters are static stadium props
              // (players/ball/officials use contact ellipses). Baked on StaticBatch commit
              // and lighting changes instead of re-rendering 2048^2 every frame.
              r.shadowMap.autoUpdate = false;
              r.shadowMap.needsUpdate = true;
            }
            // Texturas nítidas em ângulos rasantes (linhas do campo, publicidade,
            // faixas de corte) — o custo é baixo e o ganho de definição é grande.
            const maxAniso = r.capabilities?.getMaxAnisotropy?.() ?? 16;
            THREE.Texture.DEFAULT_ANISOTROPY = Math.min(
              Math.max(
                1,
                Math.round(
                  (eff === "alta" ? 16 : eff === "media" ? 8 : 4) * sceneBudget.textureScale,
                ),
              ),
              maxAniso,
            );
          }}
        >
          <CanvasLifecycle onStatus={setCanvasStatus} />
          <MobileFramebufferBudget
            performanceScale={isPerf120 ? perf120State.scale3d : null}
            tier={sceneTier}
            requested={requestedDpr}
          />
          {onRenderedFrame && !paused ? (
            <RenderedFrameBridge onFrame={onRenderedFrame} context={measurementContext} />
          ) : null}
          <FirstMatchFrame
            startedAt={startedAt.current}
            quality={quality}
            backend={backend}
            onFirstFrame={() => {
              uncovering.current = whenFramesSettle(() => {
                if (showStartupOverlay) setDrawnBackend(backend);
                onFirstFrame?.();
              });
            }}
          />
          <PausedCameraFrames paused={paused} visible={visible} mode={mode} frameTick={frameTick} />
          <CompressedTextures
            enabled={quality === "alta" && (!showStartupOverlay || drawnBackend === backend)}
          />
          <RuntimeBudget
            tier={sceneTier}
            enabled={vis.adaptive}
            suspended={paused}
            frameTarget={isPerf120 ? 120 : vis.frameTarget === 60 ? 60 : "auto"}
            onChange={setPressure}
            onPerformance120Change={setPerf120State}
          />
          <QualityPressure.Provider value={pressure}>
            <RuntimeSceneBudgetContext.Provider value={sceneBudget}>
              <StadiumScene
                sim={sim}
                mode={mode}
                quality={eff}
                look={look}
                shadows={shadowsOn}
                backend={backend}
                postIntensity={
                  vis.postIntensity *
                  (vis.quality === "cinema" ? 1.12 : 1) *
                  (isPerf120 ? perf120State.bloomScale : 1)
                }
                supporters={supporters}
                venueCapacity={venueCapacity}
                adaptive={vis.adaptive}
                performance120={isPerf120}
                measurementKey={renderMeasurementKey}
                suspended={paused}
              />
            </RuntimeSceneBudgetContext.Provider>
          </QualityPressure.Provider>
          {vis.showFps && !paused ? (
            <FpsMeter
              key={renderMeasurementKey}
              onSample={onFpsSample}
              backend={backend}
              quality={eff}
            />
          ) : null}
        </Canvas>
        {showStartupOverlay && drawnBackend !== backend && <MatchLoading phase="renderer" />}
      </GraphicsBoundary>
      {vis.showFps && !paused ? (
        <FpsHud
          subscribe={fpsChannel.subscribe}
          measurementKey={renderMeasurementKey}
          {...(isPerf120
            ? {
                scale3dLabel: `3D ${Math.round(perf120State.scale3d * 100)}%${
                  perf120State.displayHz ? ` · ${perf120State.displayHz}Hz` : ""
                }`,
              }
            : {})}
        />
      ) : null}
      {quality === "baixa" ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 90% at 50% 45%, transparent 60%, rgba(0,0,0,0.24) 100%)",
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Memoizado: o HUD da partida re-renderiza várias vezes por segundo e não deve
 * reconstruir a árvore 3D. Só mudanças reais de sim/câmera/qualidade renderizam.
 */
export const Stadium3D = memo(Stadium3DImpl);
