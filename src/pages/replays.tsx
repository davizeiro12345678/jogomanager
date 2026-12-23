import {
  EmptyState,
  ErrorPanel,
  PrimaryLink,
  ScreenHeader,
  SectionCard,
  SkeletonRows,
} from "@/components/game/screen-kit";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { useT } from "@/i18n/provider";

import { GameShell } from "@/components/game/GameShell";

import { Stadium3D, type CameraMode, type Quality } from "@/components/game/LazyStadium";

import { detectQuality } from "@/game/device";

import {
  canExportVideo,
  deleteReplay,
  listReplays,
  recordCanvas,
  ReplaySim,
  type Replay,
} from "@/game/replay";

import { useCareer } from "@/hooks/useCareer";

const CAMERAS: [CameraMode, string][] = [
  ["broadcast", "Transmissão"],
  ["goal", "Atrás do gol"],
  ["tactical", "Tática"],
  ["fan", "Torcida"],
  ["rail", "Rente ao campo"],
];

export function ReplaysPage() {
  const { lang } = useT();
  const copy = careerScreenMessages(lang);
  const { career } = useCareer();
  const [list, setList] = useState<Replay[] | null>(null);
  const [current, setCurrent] = useState<Replay | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const lastOpened = useRef<string | null>(null);
  const watchButtons = useRef(new Map<string, HTMLButtonElement>());
  useLayoutEffect(() => {
    if (current || !lastOpened.current) return;
    const trigger = watchButtons.current.get(lastOpened.current);
    if (trigger) {
      lastOpened.current = null;
      trigger.focus();
    }
  }, [current]);

  useEffect(() => {
    let active = true;
    setLoadError(false);
    setList(null);
    void listReplays()
      .then((replays) => {
        if (active) setList(replays);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [refresh]);

  const remove = useCallback(async (id: string) => {
    setActionError(null);
    try {
      await deleteReplay(id);
      setList(await listReplays());
      setCurrent((c) => (c?.id === id ? null : c));
    } catch {
      setActionError("Não foi possível apagar o replay neste aparelho.");
    }
  }, []);

  const body = (
    <div className="space-y-4">
      <div>
        <ScreenHeader title="Galeria de replays" />
        <p className="text-sm text-muted-foreground">{copy.replayLimit}</p>
      </div>

      {actionError ? (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      ) : null}

      {current ? (
        <ReplayPlayer replay={current} onClose={() => setCurrent(null)} />
      ) : loadError ? (
        <ErrorPanel
          hint="Não foi possível abrir os replays salvos neste aparelho."
          onRetry={() => setRefresh((value) => value + 1)}
        />
      ) : list === null ? (
        <SkeletonRows />
      ) : list.length === 0 ? (
        <EmptyState
          title="Nenhum replay salvo"
          hint="Termine uma partida da carreira para rever seus lances aqui."
          action={
            career ? (
              <PrimaryLink to="/match">{copy.playCareerMatch}</PrimaryLink>
            ) : (
              <PrimaryLink to="/new">{copy.createCareer}</PrimaryLink>
            )
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => (
            <li key={r.id} className="rounded-2xl border border-border/60 surface-card p-4">
              <p className="font-display text-lg uppercase tracking-wide">{r.title}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(r.createdAt).toLocaleString()} · {Math.round(r.frames.length / 4)}s de
                jogo
              </p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  ref={(node) => {
                    if (node) watchButtons.current.set(r.id, node);
                    else watchButtons.current.delete(r.id);
                  }}
                  onClick={() => {
                    lastOpened.current = r.id;
                    setCurrent(r);
                  }}
                  className="rounded-lg bg-primary px-3 py-1.5 font-display text-xs uppercase tracking-wider text-primary-foreground"
                >
                  Assistir
                </button>
                <button
                  type="button"
                  onClick={() => void remove(r.id)}
                  className="rounded-lg border border-border/60 px-3 py-1.5 font-display text-xs uppercase tracking-wider text-muted-foreground"
                >
                  Apagar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return career ? (
    <GameShell career={career}>{body}</GameShell>
  ) : (
    <main className="pitch-bg min-h-dvh px-4 py-14">
      <div className="mx-auto max-w-5xl">{body}</div>
    </main>
  );
}

function ReplayPlayer({ replay, onClose }: { replay: Replay; onClose: () => void }) {
  const sim = useMemo(() => new ReplaySim(replay), [replay]);
  const [camera, setCamera] = useState<CameraMode>("broadcast");
  const [quality] = useState<Quality>(() => detectQuality() as Quality);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [t, setT] = useState(0);
  const [recording, setRecording] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    titleRef.current?.focus();
  }, []);
  const stopRef = useRef<null | (() => Promise<Blob>)>(null);

  useEffect(() => {
    return () => {
      const stop = stopRef.current;
      stopRef.current = null;
      if (stop) void stop().catch(() => undefined);
    };
  }, []);

  sim.speed = speed;

  useEffect(() => {
    let raf = 0;
    let last = 0;
    function loop(now: number) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - (last || now)) / 1000);
      last = now;
      if (!playing) return;
      sim.step(dt);
      setT(sim.time);
      if (sim.finished) setPlaying(false);
    }
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sim, playing]);

  const exportVideo = useCallback(async () => {
    setExportError(null);
    const canvas = wrapRef.current?.querySelector("canvas");
    if (!canvas) {
      setExportError("O campo ainda não está pronto para gravação de vídeo.");
      return;
    }
    try {
      if (recording && stopRef.current) {
        const stop = stopRef.current;
        stopRef.current = null;
        const blob = await stop();
        setRecording(false);
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${replay.title.replace(/\s+/g, "-").toLowerCase()}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        return;
      }
      const rec = recordCanvas(canvas);
      stopRef.current = rec.stop;
      setRecording(true);
    } catch {
      stopRef.current = null;
      setRecording(false);
      setExportError("Não foi possível exportar o vídeo neste navegador.");
    }
  }, [recording, replay.title]);

  const dur = sim.duration || 1;

  return (
    <SectionCard className="rounded-2xl border border-border/60 surface-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 ref={titleRef} tabIndex={-1} className="font-display text-lg uppercase tracking-wide">
          {replay.title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto rounded-lg border border-border/60 px-3 py-1.5 font-display text-xs uppercase tracking-wider text-muted-foreground"
        >
          Voltar
        </button>
      </div>

      <div ref={wrapRef} className="mt-3 h-[420px] overflow-hidden rounded-xl">
        <Stadium3D
          sim={sim}
          mode={camera}
          quality={quality}
          paused={!playing}
          frameTick={t}
          showStartupOverlay
        />
      </div>

      {exportError ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {exportError}
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (sim.finished) {
              sim.seek(0);
              setT(0);
            }
            setPlaying((p) => !p);
          }}
          className="rounded-lg bg-primary px-3 py-1.5 font-display text-xs uppercase tracking-wider text-primary-foreground"
        >
          {playing ? "Pausar" : "Reproduzir"}
        </button>
        {[1, 2, 4].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSpeed(s)}
            className={`rounded-lg px-2.5 py-1.5 font-display text-xs uppercase tracking-wider ${
              speed === s ? "bg-primary/15 text-primary" : "text-muted-foreground"
            }`}
          >
            {s}x
          </button>
        ))}
        <select
          value={camera}
          onChange={(e) => setCamera(e.target.value as CameraMode)}
          className="rounded-lg border border-border/60 bg-background px-2 py-1.5 text-xs"
          aria-label="Câmera"
        >
          {CAMERAS.map(([m, label]) => (
            <option key={m} value={m}>
              {label}
            </option>
          ))}
        </select>
        {canExportVideo() ? (
          <button
            type="button"
            onClick={() => void exportVideo()}
            className="rounded-lg border border-border/60 px-3 py-1.5 font-display text-xs uppercase tracking-wider"
          >
            {recording ? "Encerrar e baixar" : "Gravar vídeo"}
          </button>
        ) : null}
        <span className="ml-auto text-xs text-muted-foreground">
          {Math.floor(t / 60)}' de {Math.floor(dur / 60)}'
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={Math.round(dur)}
        value={Math.round(t)}
        onChange={(e) => {
          const position = Number(e.target.value);
          sim.seek(position === Math.round(dur) ? dur : position);
          setT(sim.time);
        }}
        aria-label="Linha do tempo"
        className="mt-2 w-full"
      />
    </SectionCard>
  );
}
