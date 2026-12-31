import {
  ArrowLeft,
  List,
  Pause,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
  MoreHorizontal,
  X,
} from "lucide-react";
import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MatchLoading } from "@/components/game/MatchLoading";
import { MatchReport } from "@/components/game/MatchReport";
import { MatchScoreLine } from "@/features/match/MatchScoreLine";
import { SkippingNote } from "@/features/match/SkippingNote";
import { Stadium3D, type CameraMode, type Quality } from "@/components/game/Stadium3D";
import { detectQuality } from "@/game/device";
import { eventPlayer, eventTeam } from "@/game/event-player";
import type { NarrationEvent } from "@/game/narrator";
import { type RefereeWhistle, refereeWhistlePattern } from "@/game/referee-whistle";
import { unreadMatchEvents } from "@/game/match-event-cursor";
import { useMatchNarration } from "@/hooks/useMatchNarration";
import { useCommentary } from "@/hooks/useSavedText";
import { NarrationSettings } from "@/components/accessibility/NarrationSettings";
import { GoalMoments } from "@/components/ui/special-moments";
import { ShortcutsDialog } from "./ShortcutsDialog";
import { aiTactics, buildTeamSetup, type Difficulty } from "@/game/quickMatch";
import { WorkerMatchView } from "@/game/live-match";
import {
  createLiveMatchController,
  type LiveMatchController,
  type MatchTrouble,
} from "@/game/simWorkerClient";
import { safeClub } from "@/game/squad";
import { CAMERA_OPTIONS } from "@/game/camera-modes";
import { cameraNames } from "@/i18n/camera-messages";
import { resetCameraInteraction } from "@/game/camera-interaction";
import { useT } from "@/i18n/provider";
import { fillMessage } from "@/i18n/feature-messages";
import { gamePartMessages } from "@/i18n/game-part-messages";
import { matchTroubleMessages } from "@/i18n/match-trouble-messages";
import { quickMatchEventCopy } from "@/i18n/quick-match-events";
import type { MatchEventLog } from "@/game/types";
import "./match-interface.css";

interface Snap {
  minute: number;
  hg: number;
  ag: number;
  hShots: number;
  aShots: number;
  poss: [number, number];
  events: MatchEventLog[];
  eventSeq: number;
  finished: boolean;
}

function snapshot(sim: WorkerMatchView): Snap {
  const started = sim.stats.home.possessionTicks + sim.stats.away.possessionTicks > 30;
  const [ph, pa] = started ? sim.possessionPct() : ([50, 50] as [number, number]);
  return {
    minute: sim.minute(),
    hg: sim.stats.home.goals,
    ag: sim.stats.away.goals,
    hShots: sim.stats.home.shots,
    aShots: sim.stats.away.shots,
    poss: [ph, pa],
    events: sim.events.slice(-12),
    eventSeq: sim.eventSeq,
    finished: sim.finished,
  };
}

export default function QuickLive({
  myId,
  oppId,
  difficulty,
  seed,
  whistle,
  onExit,
}: {
  myId: string;
  oppId: string;
  difficulty: Difficulty;
  seed: string;
  whistle?: RefereeWhistle | null;
  onExit: () => void;
}) {
  const setups = useMemo(() => {
    const ai = aiTactics(difficulty);
    return {
      home: buildTeamSetup(myId),
      // Activate v2 only for newly started CPU quick-match opponents.
      // Old replay/career simulations remain on the historical ruleset.
      away: buildTeamSetup(oppId, "4-4-2", ai.mentality, ai.pressing, { tacticalAiRevision: 4 }),
      seed,
      rulesRevision: 2 as const,
      contactPhysicsRevision: 10 as const,
    };
  }, [myId, oppId, difficulty, seed]);
  const sim = useMemo(() => new WorkerMatchView(setups.home, setups.away), [setups]);

  const { t, lang } = useT();
  const tell = useCommentary();
  const [quality] = useState<Quality>(() => {
    // `?q=baixa|media|alta` força o nível gráfico (testes, suporte e aparelhos fracos)
    if (typeof window !== "undefined") {
      const q = new URLSearchParams(window.location.search).get("q");
      if (q === "baixa" || q === "media" || q === "alta") return q;
    }
    return detectQuality() as Quality;
  });
  const [camera, setCamera] = useState<CameraMode>("broadcast");
  const [speed, setSpeed] = useState(1);
  const [pausedManually, setPausedManually] = useState(false);
  const [done, setDone] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const overlayPausesMatch = showTools || dialogOpen;
  const paused = pausedManually || overlayPausesMatch;
  const { narrating, setNarrating, caption, narratorRef } = useMatchNarration(sim, paused);
  const toolsTrigger = useRef<HTMLButtonElement>(null);
  const eventFeedClose = useRef<HTMLButtonElement>(null);
  // Opening the feed hides the Tools button that had focus. Move focus to
  // the new panel so keyboard and screen-reader users do not fall back to body.
  useLayoutEffect(() => {
    if (showEvents) eventFeedClose.current?.focus({ preventScroll: true });
  }, [showEvents]);
  const matchHeading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    matchHeading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(
    () => () => {
      resetCameraInteraction();
    },
    [],
  );
  const [snap, setSnap] = useState<Snap>(() => snapshot(sim));
  const [renderReadyView, setRenderReadyView] = useState<WorkerMatchView | null>(null);
  const [runtimeWarning, setRuntimeWarning] = useState<{
    view: WorkerMatchView;
    kind: MatchTrouble;
  } | null>(null);
  const warning = runtimeWarning?.view === sim ? runtimeWarning.kind : null;
  const stopped = warning === "stopped";
  useEffect(() => {
    if (!warning || stopped) return;
    const timer = setTimeout(() => setRuntimeWarning(null), 8000);
    return () => clearTimeout(timer);
  }, [runtimeWarning, warning, stopped]);
  const controllerRef = useRef<LiveMatchController | null>(null);

  const speedRef = useRef(speed);
  speedRef.current = speed;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const cursorRef = useRef(0);
  const whistleCursor = useRef(0);
  useEffect(() => {
    whistleCursor.current = 0;
  }, [sim]);
  useEffect(() => {
    const fresh = unreadMatchEvents(sim.events, sim.eventSeq, whistleCursor.current);
    whistleCursor.current = Math.max(whistleCursor.current, sim.eventSeq);
    if (!whistle || document.hidden) return;
    // Avoid overlapping whistles if a batch contains several referee decisions.
    const cue = [...fresh].reverse().find((e) => refereeWhistlePattern(e.type).length);
    if (cue) whistle.play(cue.type);
  }, [snap, sim, whistle]);

  useEffect(() => {
    cursorRef.current = sim.eventSeq;
  }, [sim]);

  useEffect(() => {
    const n = narratorRef.current;
    if (!n) return;
    const fresh = unreadMatchEvents(sim.events, sim.eventSeq, cursorRef.current);
    cursorRef.current = Math.max(cursorRef.current, sim.eventSeq);
    for (const e of fresh) {
      const ev: NarrationEvent | null =
        e.type === "red"
          ? "redCard"
          : e.type === "yellow"
            ? "card"
            : (
                  [
                    "goal",
                    "save",
                    "shot",
                    "post",
                    "chance",
                    "foul",
                    "corner",
                    "sub",
                    "kickoff",
                    "halftime",
                    "fulltime",
                  ] as const
                ).includes(e.type as never)
              ? (e.type as NarrationEvent)
              : null;
      if (!ev) continue;
      const neutral = ev === "kickoff" || ev === "halftime" || ev === "fulltime";
      if (e.side === "neutral" && !neutral) continue;
      const goalDifference = Math.abs(snap.hg - snap.ag);
      const importance =
        snap.minute >= 80 && goalDifference <= 1
          ? "decisive"
          : snap.minute >= 65
            ? "pressure"
            : "routine";
      const player = eventPlayer(e);
      n.speak(ev, sim[eventTeam(e)].short, {
        minute: e.minute,
        homeGoals: snap.hg,
        awayGoals: snap.ag,
        importance,
        ...(player ? { player } : {}),
      });
    }
  }, [snap, sim, narratorRef]);

  useEffect(() => {
    const controller = createLiveMatchController({
      ...setups,
      view: sim,
      onFirstFrame: setRenderReadyView,
      onSnapshot: (view) => setSnap(snapshot(view)),
      onFinished: (view) => {
        setSnap(snapshot(view));
        setSkipping(false);
        setDone(true);
      },
      onError: (kind) => {
        // A match that goes on also goes on with its skip.
        if (kind !== "continued") setSkipping(false);
        setRuntimeWarning({ view: sim, kind });
      },
    });
    controllerRef.current = controller;
    setSkipping(false);
    const onVisibility = () => controller.pause(document.hidden || pausedRef.current);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      controller.dispose();
      controllerRef.current = null;
    };
  }, [setups, sim]);

  useEffect(() => controllerRef.current?.pause(document.hidden || paused), [paused]);
  useEffect(() => controllerRef.current?.setSpeed(speed), [speed]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (event.defaultPrevented || target?.closest('[role="dialog"]')) return;
      if (event.key === "Escape" && (showEvents || showTools)) {
        setShowEvents(false);
        setShowTools(false);
        toolsTrigger.current?.focus();
        return;
      }
      if (
        target?.closest("input,select,textarea,button,[contenteditable=true]") ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      if (event.code === "Space") {
        event.preventDefault();
        if (!overlayPausesMatch && !stopped) setPausedManually((p) => !p);
      }
      if (event.key.toLowerCase() === "c")
        setCamera(
          (mode) =>
            CAMERA_OPTIONS[
              (CAMERA_OPTIONS.findIndex((option) => option.id === mode) + 1) % CAMERA_OPTIONS.length
            ]!.id,
        );
      if (event.key.toLowerCase() === "n") setNarrating((v) => !v);
      if (!stopped && ["1", "2", "3", "4"].includes(event.key))
        setSpeed([1, 2, 4, 8][Number(event.key) - 1]!);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [overlayPausesMatch, setNarrating, showEvents, showTools, stopped]);

  const skip = useCallback(() => {
    setShowTools(false);
    setSkipping(true);
    controllerRef.current?.skip();
  }, []);

  const home = safeClub(myId);
  const away = safeClub(oppId);

  return (
    <div className="match-interface quick-match">
      <div className="match-quick-stage">
        {/* Give the simulation its first frame before starting the renderer's
            WebGL, shader compilation and optional crowd/turf workers. */}
        {renderReadyView !== sim ? (
          <MatchLoading />
        ) : (
          <Suspense fallback={<MatchLoading />}>
            <Stadium3D
              sim={sim}
              mode={camera}
              quality={quality}
              paused={paused || done}
              showStartupOverlay
              measurementKey={`quick:r${setups.rulesRevision ?? 1}:${setups.seed}:${setups.home.clubId}:${setups.away.clubId}`}
            />
          </Suspense>
        )}
      </div>
      <button
        type="button"
        onClick={onExit}
        aria-label={t("match.back")}
        className="match-quick-back"
      >
        <ArrowLeft size={18} />
      </button>
      <p role="status" className="sr-only">
        {paused ? t("match.paused") : ""}
      </p>
      <h1 ref={matchHeading} tabIndex={-1} className="sr-only">
        {fillMessage(gamePartMessages(lang).quickHeading, {
          title: t("quick.title"),
          home: home.name,
          away: away.name,
        })}
      </h1>
      <SkippingNote skipping={skipping} />
      <GoalMoments
        match={`quick:${setups.seed}`}
        minute={snap.minute}
        finished={snap.finished}
        side="home"
        scorers={sim.scorers}
        name={home.name}
      />

      <div className="match-quick-score-wrap">
        <div
          className="match-scoreboard match-scoreboard-quick"
          aria-label={`${home.short} ${snap.hg}, ${away.short} ${snap.ag}, ${t("match.minute")} ${snap.minute}`}
        >
          <MatchScoreLine
            home={home}
            away={away}
            homeGoals={snap.hg}
            awayGoals={snap.ag}
            clock={`${paused ? "Ⅱ " : ""}${snap.minute}'`}
          />
          <div
            aria-hidden="true"
            className="match-quick-possession"
            style={{ backgroundColor: away.primary }}
          >
            <div
              className="h-full w-full origin-left transition-transform duration-[var(--motion-enter)]"
              style={{
                transform: `scaleX(${snap.poss[0] / 100})`,
                backgroundColor: home.primary,
              }}
            />
          </div>
          <div className="match-quick-statistics">
            <span>
              {t("match.possession")} {snap.poss[0]}%
            </span>
            <span>
              {t("match.shots")} {snap.hShots} – {snap.aShots}
            </span>
            <span>
              {t("match.possession")} {snap.poss[1]}%
            </span>
          </div>
          {warning ? (
            <div className="match-quick-runtime-warning">
              <p role="alert">{matchTroubleMessages(lang)[warning]}</p>
              {stopped ? (
                <button type="button" onClick={onExit}>
                  {t("match.back")}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {showEvents ? (
        <div aria-label={t("match.events")} role="log" className="match-quick-feed">
          <div className="match-quick-tools-heading">
            <strong>{t("match.events")}</strong>
            <button
              ref={eventFeedClose}
              type="button"
              aria-label={t("common.close")}
              onClick={() => {
                setShowEvents(false);
                toolsTrigger.current?.focus();
              }}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          {snap.events.length === 0 ? (
            <p className="p-2 text-white/80">{t("match.eventsEmpty")}</p>
          ) : null}
          {[...snap.events].reverse().map((event, index) => {
            const team = event.side === "neutral" ? null : event.side === "home" ? home : away;
            const copy = quickMatchEventCopy(lang, event.type);
            const sentence = tell(event.text);
            return (
              <div
                key={snap.eventSeq - index}
                className={`match-quick-event ${event.type === "goal" ? "font-display text-primary" : ""}`}
              >
                <span className="w-8 shrink-0 tabular-nums text-white/70">{event.minute}'</span>
                {sentence ? (
                  <span>{sentence}</span>
                ) : (
                  <details>
                    <summary>
                      <bdi lang={copy.lang}>{copy.label}</bdi>
                      {team && (
                        <>
                          {" "}
                          · <bdi>{team.short}</bdi>
                        </>
                      )}
                    </summary>
                    <p lang="pt-BR" dir="ltr">
                      {event.text}
                    </p>
                  </details>
                )}
              </div>
            );
          })}
        </div>
      ) : null}

      <div aria-label={t("match.controls")} role="group" className="match-quick-transport">
        {caption && (
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="match-caption pointer-events-none absolute inset-x-0 bottom-full mb-3 mx-auto text-center"
          >
            {caption}
          </div>
        )}
        <button
          onClick={() => setPausedManually((p) => !p)}
          disabled={overlayPausesMatch || stopped}
          aria-label={t(paused ? "match.resume" : "match.pause")}
          aria-pressed={paused}
          className="grid h-11 w-11 place-items-center rounded-full bg-primary text-primary-foreground"
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <select
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
          disabled={stopped}
          aria-label={t("match.speed")}
          className="match-quick-speed"
        >
          {[1, 2, 4, 8].map((s) => (
            <option key={s} value={s}>
              {s}×
            </option>
          ))}
        </select>
        <select
          aria-label={t("match.camera")}
          value={camera}
          onChange={(event) => setCamera(event.target.value as CameraMode)}
          className="match-quick-camera"
        >
          {CAMERA_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {cameraNames(lang)[option.id]}
            </option>
          ))}
        </select>
        <button
          ref={toolsTrigger}
          type="button"
          aria-label={t("match.moreControls")}
          title={t("match.moreControls")}
          aria-expanded={showTools}
          aria-controls="match-quick-tools"
          className="match-quick-more"
          onClick={() => {
            setShowTools((open) => !open);
          }}
        >
          <MoreHorizontal size={21} aria-hidden="true" />
        </button>
      </div>

      <div
        id="match-quick-tools"
        hidden={!showTools}
        className="match-quick-tools"
        role="group"
        aria-label={t("match.moreControls")}
      >
        <div className="match-quick-tools-heading">
          <strong>{t("match.moreControls")}</strong>
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => {
              setShowTools(false);
              toolsTrigger.current?.focus();
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="match-quick-summary">
          {t("match.possession")} {snap.poss[0]}% / {snap.poss[1]}% · {t("match.shots")}{" "}
          {snap.hShots}–{snap.aShots}
        </p>
        <button
          type="button"
          className="match-tool-action"
          aria-pressed={showEvents}
          onClick={() => {
            setShowEvents((v) => !v);
            setShowTools(false);
          }}
        >
          <List size={18} aria-hidden="true" />
          {t("match.events")}
        </button>
        <button
          type="button"
          className="match-tool-action"
          aria-pressed={narrating}
          onClick={() => setNarrating((v) => !v)}
        >
          {narrating ? (
            <Volume2 size={18} aria-hidden="true" />
          ) : (
            <VolumeX size={18} aria-hidden="true" />
          )}
          {t(narrating ? "narration.off" : "narration.on")}
        </button>
        <NarrationSettings showLabel className="match-tool-action" onOpenChange={setDialogOpen} />
        <ShortcutsDialog
          quick
          showLabel
          className="match-tool-action"
          onOpenChange={setDialogOpen}
        />
        <button type="button" className="match-tool-action" onClick={skip} disabled={stopped}>
          <SkipForward size={18} aria-hidden="true" />
          {t("match.skip")}
        </button>
      </div>

      {done ? (
        <MatchReport
          sim={sim}
          homeId={myId}
          awayId={oppId}
          mySide="home"
          mode="quick"
          onFinish={onExit}
        />
      ) : null}
    </div>
  );
}
