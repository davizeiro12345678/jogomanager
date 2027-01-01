import { Link } from "@tanstack/react-router";
import { ArrowLeft, Pause, Play, Video } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { useDialogLife } from "@/components/game/dialog-life";
import { GameShell } from "@/components/game/GameShell";
import { Stadium3D, type CameraMode, type Quality } from "@/components/game/LazyStadium";
import { RangeField } from "@/components/game/RangeField";
import {
  EmptyState,
  ErrorPanel,
  PrimaryLink,
  SectionCard,
  SkeletonRows,
} from "@/components/game/screen-kit";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import { useListMotion } from "@/components/ui/use-list-motion";
import { detectQuality } from "@/game/device";
import { deleteReplay, listReplays, type Replay } from "@/game/replay";
import { canExportVideo, recordCanvas, replayCutAt, ReplaySim } from "@/game/replay-player";
import { LIVE_MATCH_CLOCK_SCALE } from "@/game/sim-contracts";
import { useCareer } from "@/hooks/useCareer";
import { cameraNames } from "@/i18n/camera-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { replayMessages } from "@/i18n/replay-messages";
import "@/components/game/career-file.css";

const CAMERAS: CameraMode[] = ["broadcast", "goal", "tactical", "fan", "rail"];
const SPEEDS = [1, 2, 4];

/** The matches kept on this device: watch one again, or free its room. */
export function ReplaysPage() {
  const { lang } = useT();
  const words = replayMessages(lang);
  const locale = featureMessageLanguage(lang);
  const { career: ready, settling } = useCareer();
  const career = ready ?? settling;
  const [list, setList] = useState<Replay[] | null>(null);
  const [current, setCurrent] = useState<Replay | null>(null);
  const [leaving, setLeaving] = useState<Replay | null>(null);
  const [failed, setFailed] = useState<"load" | "remove" | null>(null);
  const [refresh, setRefresh] = useState(0);
  const rows = useListMotion<HTMLUListElement>();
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
  /** The place of a row that was deleted, until the focus of its button has a new one. */
  const removedAt = useRef<number | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const at = removedAt.current;
    if (at === null || !list) return;
    removedAt.current = null;
    if (document.activeElement && document.activeElement !== document.body) return;
    const next = list[Math.min(at, list.length - 1)];
    (next ? watchButtons.current.get(next.id) : titleRef.current)?.focus();
  }, [list]);

  useEffect(() => {
    let active = true;
    setFailed(null);
    setList(null);
    listReplays().then(
      (replays) => active && setList(replays),
      () => active && setFailed("load"),
    );
    return () => {
      active = false;
    };
  }, [refresh]);

  const remove = async (id: string) => {
    setFailed(null);
    try {
      await deleteReplay(id);
      removedAt.current = list?.findIndex((replay) => replay.id === id) ?? null;
      setList((kept) => kept?.filter((replay) => replay.id !== id) ?? null);
    } catch {
      setFailed("remove");
    }
  };

  const body = (
    <div className="file-page" lang={locale} dir="ltr">
      <header className="file-head">
        <h1 ref={titleRef} tabIndex={-1}>
          {words.title}
        </h1>
        <p>{words.intro}</p>
      </header>

      {failed === "remove" ? (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {words.removeFailed}
        </p>
      ) : null}

      {current ? (
        <ReplayPlayer replay={current} onClose={() => setCurrent(null)} />
      ) : failed === "load" ? (
        <ErrorPanel hint={words.loadFailed} onRetry={() => setRefresh((value) => value + 1)} />
      ) : list === null ? (
        <SkeletonRows label={words.loading} />
      ) : list.length === 0 ? (
        <EmptyState
          title={words.none}
          hint={words.noneHint}
          action={
            career ? (
              <PrimaryLink to="/pre-jogo">{words.play}</PrimaryLink>
            ) : (
              <PrimaryLink to="/new">{words.create}</PrimaryLink>
            )
          }
        />
      ) : (
        <SectionCard>
          <ul ref={rows} className="file-rows">
            {list.map((replay) => (
              <li key={replay.id} className="flex-wrap">
                <span className="min-w-40 flex-1">
                  <strong>{replay.title}</strong>
                  <small>
                    {new Date(replay.createdAt).toLocaleString(locale, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </small>
                  <CutNote replay={replay} />
                </span>
                <Button
                  type="button"
                  ref={(node) => {
                    if (node) watchButtons.current.set(replay.id, node);
                    else watchButtons.current.delete(replay.id);
                  }}
                  aria-label={fillMessage(words.watchThis, { title: replay.title })}
                  onClick={() => {
                    lastOpened.current = replay.id;
                    setCurrent(replay);
                  }}
                >
                  <Play aria-hidden="true" /> {words.watch}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={fillMessage(words.removeThis, { title: replay.title })}
                  onClick={() => setLeaving(replay)}
                >
                  {words.remove}
                </Button>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      {leaving ? (
        <RemoveReplay
          replay={leaving}
          onConfirm={() => void remove(leaving.id)}
          onClose={() => setLeaving(null)}
        />
      ) : null}
    </div>
  );

  return career ? (
    <GameShell career={career}>{body}</GameShell>
  ) : (
    <main className="pitch-bg min-h-dvh px-4 py-12">
      <div className="career-content mx-auto max-w-5xl">
        <Link to="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
          <ArrowLeft size={16} aria-hidden="true" />
          {words.home}
        </Link>
        {body}
      </div>
    </main>
  );
}

/** The title carries the final score, which a match skipped to the end never shows. */
function CutNote({ replay }: { replay: Replay }) {
  const { lang } = useT();
  const minute = replayCutAt(replay);
  if (minute === null) return null;
  return <small>{fillMessage(replayMessages(lang).cut, { n: minute })}</small>;
}

/** A replay has no copy anywhere else, so it asks once. */
function RemoveReplay({
  replay,
  onConfirm,
  onClose,
}: {
  replay: Replay;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const { lang } = useT();
  const words = replayMessages(lang);
  // Deletes once the dialog has left and given the focus back: the row is still there to
  // take it, and the page moves it on when the row goes.
  const confirmed = useRef(false);
  const life = useDialogLife(() => {
    if (confirmed.current) onConfirm();
    onClose();
  });
  return (
    <AlertDialog open={life.open} onOpenChange={life.onOpenChange}>
      <AlertDialogContent
        lang={featureMessageLanguage(lang)}
        dir="ltr"
        onCloseAutoFocus={life.onCloseAutoFocus}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {fillMessage(words.askRemove, { title: replay.title })}
          </AlertDialogTitle>
          <AlertDialogDescription>{words.askRemoveText}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{words.keep}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (life.open) confirmed.current = true;
            }}
          >
            {words.yesRemove}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function ReplayPlayer({ replay, onClose }: { replay: Replay; onClose: () => void }) {
  const { lang } = useT();
  const words = replayMessages(lang);
  const names = cameraNames(lang);
  const sim = useMemo(() => new ReplaySim(replay), [replay]);
  const [camera, setCamera] = useState<CameraMode>("broadcast");
  const [quality] = useState<Quality>(() => detectQuality() as Quality);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [t, setT] = useState(0);
  const [recording, setRecording] = useState<"off" | "on" | "stopping">("off");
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
      // The recording runs on the clock of the match, like the live one did.
      sim.step(dt * LIVE_MATCH_CLOCK_SCALE);
      setT(sim.time);
      if (sim.finished) setPlaying(false);
    }
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sim, playing]);

  const exportVideo = useCallback(async () => {
    if (recording === "stopping") return;
    setExportError(null);
    const canvas = wrapRef.current?.querySelector("canvas");
    if (!canvas) {
      setExportError(words.notReady);
      return;
    }
    try {
      if (stopRef.current) {
        const stop = stopRef.current;
        stopRef.current = null;
        setRecording("stopping");
        const blob = await stop();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        const extension = blob.type.startsWith("video/mp4") ? "mp4" : "webm";
        a.download = `${replay.title.replace(/\s+/g, "-").toLowerCase()}.${extension}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        // The second click of a double click can still come: it must not record again.
        setTimeout(() => setRecording("off"), 400);
        return;
      }
      const rec = recordCanvas(canvas);
      stopRef.current = rec.stop;
      setRecording("on");
    } catch {
      stopRef.current = null;
      setRecording("off");
      setExportError(words.recordFailed);
    }
  }, [recording, replay.title, words]);

  const end = sim.duration || 1;
  const minutes = (seconds: number) => Math.floor(seconds / 60);

  return (
    <SectionCard>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 ref={titleRef} tabIndex={-1} className="screen-section-title">
          {replay.title}
        </h2>
        <Button type="button" variant="outline" onClick={onClose}>
          {words.back}
        </Button>
      </div>

      <div
        ref={wrapRef}
        className="aspect-square max-h-[70dvh] w-full overflow-hidden rounded-xl sm:aspect-video"
      >
        <Stadium3D
          sim={sim}
          mode={camera}
          quality={quality}
          paused={!playing}
          frameTick={t}
          showStartupOverlay
        />
      </div>

      <div className="mt-4">
        <RangeField
          label={words.timeline}
          value={Math.round(t)}
          text={fillMessage(words.position, { now: minutes(t), end: minutes(end) })}
          min={0}
          max={Math.round(end)}
          onChange={(position) => {
            sim.seek(position === Math.round(end) ? end : position);
            setT(sim.time);
          }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          onClick={() => {
            if (sim.finished) {
              sim.seek(0);
              setT(0);
            }
            setPlaying((p) => !p);
          }}
        >
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {playing ? words.pause : sim.finished ? words.again : words.resume}
        </Button>
        <div role="group" aria-label={words.speed} className="flex gap-1">
          {SPEEDS.map((s) => (
            <Button
              key={s}
              type="button"
              variant={speed === s ? "secondary" : "ghost"}
              aria-pressed={speed === s}
              onClick={() => setSpeed(s)}
            >
              {s}×
            </Button>
          ))}
        </div>
        <Field label={words.camera} hideLabel className="min-w-32">
          <NativeSelect value={camera} onChange={(e) => setCamera(e.target.value as CameraMode)}>
            {CAMERAS.map((mode) => (
              <option key={mode} value={mode}>
                {names[mode]}
              </option>
            ))}
          </NativeSelect>
        </Field>
        {canExportVideo() ? (
          <Button
            type="button"
            variant="outline"
            aria-disabled={recording === "stopping"}
            onClick={() => void exportVideo()}
          >
            <Video aria-hidden="true" /> {recording === "off" ? words.record : words.stopRecord}
          </Button>
        ) : null}
      </div>
      <p role="status" className="file-note">
        {recording === "on" ? words.recording : null}
      </p>
      {exportError ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {exportError}
        </p>
      ) : null}
    </SectionCard>
  );
}
