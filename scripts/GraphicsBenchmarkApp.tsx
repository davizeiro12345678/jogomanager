import { useEffect, useRef, useState } from "react";
import { readDrawInventory } from "./graphics-draw-inventory";

import { Stadium3D, type Quality } from "../src/components/game/Stadium3D";

import { benchmarkTeam, type GraphicsFixtureInit } from "./graphics-fixture";

import { CAMERA_OPTIONS, type CameraMode } from "../src/game/camera-modes";

import { cameraNames } from "../src/i18n/camera-messages";

import { WorkerMatchView } from "../src/game/live-match";

import { DEFAULT_VISUAL } from "../src/game/visual-settings";

import { nativeMeasurementTiming } from "../src/game/native-performance-contract";

import {
  resolveGraphicsBenchmark,
  graphicsBenchmarkSceneMetadata,
  type GraphicsBenchmarkMetadata,
} from "./graphics-benchmark-contract";

// Dedicated origin and explicit settings; no career saves or authentication.
// Use the store's existing public persistence contract, before first render.
const settingsKey = "manager3d.visual.v3";

import { graphicsPresetPatch } from "../src/game/graphics-presets";
const benchmark = resolveGraphicsBenchmark(location.search);
const fast =
  benchmark.viewport.width === 1920 &&
  benchmark.quality === "alta" &&
  new URLSearchParams(location.search).get("profile") === "120";

const rendererQuality: Quality = benchmark.quality === "cinema" ? "alta" : benchmark.quality;

const measurementTiming = nativeMeasurementTiming(location.search);

type BenchmarkWindow = Window & {
  __PFM_GRAPHICS_BENCHMARK__?: GraphicsBenchmarkMetadata;
};

function setBenchmarkMetadata(camera: CameraMode) {
  (window as BenchmarkWindow).__PFM_GRAPHICS_BENCHMARK__ = { ...benchmark, camera };
}

localStorage.setItem(
  settingsKey,
  JSON.stringify({
    ...DEFAULT_VISUAL,
    quality: benchmark.quality,
    adaptive: false,
    showFps: false,
    time: benchmark.time,
    weather: benchmark.weather,
    mow: benchmark.mow,
    resolutionScale: 1,
    // Post effects off, as the automatic quality does on a shared video chip.
    ...(new URLSearchParams(location.search).get("post") === "0" ? { postFx: false } : {}),
    ...(fast ? graphicsPresetPatch("performance120") : {}),
  }),
);

setBenchmarkMetadata(benchmark.camera);

export function Benchmark() {
  const [controller, setController] = useState<{ view: WorkerMatchView; isWorker: boolean } | null>(
    null,
  );
  const [sample, setSample] = useState<Record<string, unknown>>({
    status: `Aquecendo ${measurementTiming.warmupMs / 1000} s; medindo ${measurementTiming.measurementMs / 1000} s`,
  });
  const [mode, setMode] = useState<CameraMode>(benchmark.camera);
  const [run, setRun] = useState(0);
  const workerRef = useRef<Worker | null>(null);
  const manual = new URLSearchParams(location.search).get("manual") === "1";
  useEffect(() => {
    const view = new WorkerMatchView(
      benchmarkTeam(benchmark.fixture.homeClubId),
      benchmarkTeam(benchmark.fixture.awayClubId),
    );
    const worker = new Worker(new URL("./graphics-fixture.worker.ts", import.meta.url), {
      type: "module",
    });
    workerRef.current = worker;
    const request: GraphicsFixtureInit = {
      type: "init",
      manual,
      seed: benchmark.seed,
      rulesRevision: benchmark.rulesRevision,
    };
    worker.postMessage(request);
    let started = false;
    worker.onmessage = (event) => {
      if ((event.data.execution?.rulesRevision ?? 1) !== benchmark.rulesRevision) {
        worker.terminate();
        throw new Error("Graphics fixture rules revision differs from the requested campaign");
      }
      view.apply(event.data);
      if (!started) {
        started = true;
        setController({ view, isWorker: true });
      }
    };
    return () => {
      workerRef.current = null;
      worker.terminate();
    };
  }, [manual, run]);
  useEffect(() => {
    setBenchmarkMetadata(mode);
  }, [mode]);
  useEffect(() => {
    const read = (event: Event) =>
      setSample((event as CustomEvent<Record<string, unknown>>).detail);
    window.addEventListener("graphics-sample", read);
    return () => window.removeEventListener("graphics-sample", read);
  }, []);
  useEffect(() => {
    const bridge = window as Window & {
      render_game_to_text?: () => string;
      advanceTime?: (ms: number) => Promise<void>;
      render_draw_inventory?: typeof readDrawInventory;
    };
    const priorAdvance = bridge.advanceTime;
    const priorText = bridge.render_game_to_text;
    const priorInventory = bridge.render_draw_inventory;
    bridge.render_draw_inventory = readDrawInventory;
    bridge.advanceTime = async (ms) => {
      if (manual) workerRef.current?.postMessage({ type: "advance", ms });
      // A worker message is sufficient to move the deterministic fixture. Do
      // not wait for rAF here: background and headless browser tabs may throttle
      // it indefinitely, which would make the benchmark test harness hang.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    };
    bridge.render_game_to_text = () =>
      JSON.stringify({
        scenario: graphicsBenchmarkSceneMetadata(benchmark, mode),
        mode,
        worker: Boolean(controller?.isWorker),
        simulation: controller
          ? {
              ...(benchmark.rulesRevision === 2
                ? { execution: controller.view.executionContract() }
                : {}),
              minute: controller.view.minute(),
              ball: {
                x: Number(controller.view.ball.x.toFixed(2)),
                z: Number(controller.view.ball.z.toFixed(2)),
                height: Number(controller.view.ball.height.toFixed(2)),
              },
              score: [controller.view.stats.home.goals, controller.view.stats.away.goals],
              possession: controller.view.possession,
            }
          : null,
        metrics: sample,
      });
    return () => {
      if (priorInventory) bridge.render_draw_inventory = priorInventory;
      else delete bridge.render_draw_inventory;
      if (priorAdvance) bridge.advanceTime = priorAdvance;
      else delete bridge.advanceTime;
      if (priorText) bridge.render_game_to_text = priorText;
      else delete bridge.render_game_to_text;
    };
  }, [controller, manual, mode, sample]);
  const names = cameraNames("pt-BR");
  return (
    <main style={{ minWidth: 0, maxWidth: "100%" }}>
      {fast && <style>{`html,body{margin:0;overflow:hidden}#metrics{display:none}`}</style>}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 16,
          alignItems: "center",
          padding: 12,
          minWidth: 0,
        }}
      >
        <strong>
          {benchmark.quality.toUpperCase()} • {benchmark.fixture.label} • {benchmark.label} • seed{" "}
          {benchmark.seed}
        </strong>
        <select
          aria-label="Câmera"
          value={mode}
          onChange={(e) => setMode(e.target.value as CameraMode)}
        >
          {CAMERA_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.id === "tactical" ? `${names.tactical} fixa (baseline)` : names[option.id]}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            setController(null);
            setRun((value) => value + 1);
          }}
        >
          Reentrar / repetir
        </button>
        <span>Worker: {String(controller?.isWorker ?? false)}</span>
      </div>
      <div
        style={{
          ...(fast ? { position: "fixed" as const, inset: 0, zIndex: 5 } : {}),
          width: fast ? "100vw" : benchmark.viewport.width,
          maxWidth: "100%",
          height: fast ? "100dvh" : benchmark.viewport.height,
        }}
      >
        {controller && (
          <Stadium3D
            key={run}
            sim={controller.view}
            mode={mode}
            quality={rendererQuality}
            {...(fast ? {} : { pixelRatio: benchmark.viewport.dpr })}
          />
        )}
      </div>
      <pre
        id="metrics"
        style={{
          padding: 16,
          whiteSpace: "pre-wrap",
          overflowWrap: "anywhere",
          maxWidth: "100%",
          boxSizing: "border-box",
        }}
      >
        {JSON.stringify(sample, null, 2)}
      </pre>
    </main>
  );
}
