import "@/components/game/match-interface.css";

import { Link, Navigate, useNavigate } from "@tanstack/react-router";

// The career navigation shell is only needed when this route has no save.
const NoCareer = lazy(() =>
  import("@/components/game/screen-kit").then((module) => ({ default: module.NoCareer })),
);
const NoClub = lazy(() =>
  import("@/components/game/NoClub").then((module) => ({ default: module.NoClub })),
);

import { toast } from "sonner";

import {
  BarChart3,
  ChevronDown,
  MessageCircle,
  Pause,
  Play,
  ShoppingBag,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BroadcastCockpit } from "@/components/game/BroadcastCockpit";

import { Stadium3D, type CameraMode, type Quality } from "@/components/game/LazyStadium";

import { MatchLoading } from "@/components/game/MatchLoading";

import { MatchMinimap } from "@/components/game/MatchMinimap";

import { nextCameraMode } from "@/game/camera-modes";

import { fpsMeter, type FpsMeasurementContext } from "@/game/fps-meter";
import {
  aboveCeiling,
  ceilingAfter,
  evaluateMatchQuality,
  type MatchQualityTrend,
} from "@/game/match-quality-autotune";
import type { RenderedFrameSample } from "@/components/game/graphics-probe";
import {
  matchMeasurementKey,
  matchMeasurementPhase,
  nextAutomaticMatchQuality,
} from "@/game/match-measurement";

import { Cutscene } from "@/components/game/Cutscene";

import { useCinematicPreload } from "@/components/game/cinematic/cinematic-loading";

import { prefersReducedMotion } from "@/game/device";
import { ceremonyMode } from "@/game/ceremony-prefs";
import { unreadMatchEvents } from "@/game/match-event-cursor";
import { shouldPauseMatch } from "@/game/match-visibility-pause";

import { POSTMATCH_SCENE_IDS, PREMATCH_SCENE_IDS } from "@/content/cutscenes";

import { WorkerMatchView } from "@/game/live-match";

import type { TeamSetup, TeamTalkKind } from "@/game/sim";

import { ReplayRecorder, saveReplay } from "@/game/replay";

import type { NarrationEvent } from "@/game/narrator";

import { useMatchNarration } from "@/hooks/useMatchNarration";

import { NarrationSettings } from "@/components/accessibility/NarrationSettings";

import { createLiveMatchController, type LiveMatchController } from "@/game/simWorkerClient";

import { reportSilent } from "@/lib/silent-errors";

import { automaticCeiling, detectQuality, detectQualityByGpu } from "@/game/device";

import {
  getBroadcastPreferences,
  setBroadcastPreferences,
  useResolvedVisual,
  type QualityPref,
} from "@/game/visual-settings";

import { eventPlayer, eventTeam } from "@/game/event-player";
import { nextFixture, restsThisRound } from "@/game/season";

import { safeClub } from "@/game/squad";

import { matchdaySupporters, worldFor } from "@/game/career-world";

import { buildTeamSetup } from "@/game/quickMatch";
import { sandboxRivalSetup } from "@/game/sandbox-rival";
import { getMatchEligibilityFailure } from "@/game/match-eligibility";

import { useCareer } from "@/hooks/useCareer";

import { fillMessage } from "@/i18n/feature-messages";
import { matchScreenMessages } from "@/i18n/match-screen-messages";
import { matchTroubleMessages } from "@/i18n/match-trouble-messages";
import { useT } from "@/i18n/provider";

import type { CareerState, ManagerLook, Player } from "@/game/types";

import { Feed, Scoreboard } from "@/features/match/MatchHud";
import { SkippingNote } from "@/features/match/SkippingNote";
import { GoalMoments } from "@/components/ui/special-moments";
const MatchManagementControls = lazy(() =>
  import("@/features/match/MatchManagementControls").then((module) => ({
    default: module.MatchManagementControls,
  })),
);

import { careerOnScreen, saveRound } from "@/features/match/match-session";
import { substitutionChoices } from "@/features/match/substitution-choices";
import { snapshot, type Snap } from "@/features/match/types";

/** Aparência padrão do treinador nas cenas, quando a carreira não tem uma. */
const FALLBACK_LOOK: ManagerLook = {
  skin: 2,
  hair: 1,
  hairColor: "#2b1d14",
  beard: 0,
  outfit: 0,
};

const INTRO_KEY = "manager3d.prematchIntro";

// Off for most players, who then never download it.
const FpsPanel = lazy(() =>
  import("@/components/game/FpsPanel").then((m) => ({ default: m.FpsPanel })),
);
const PrematchCeremony = lazy(() =>
  import("@/components/game/PrematchCeremony").then((module) => ({
    default: module.PrematchCeremony,
  })),
);

const MatchDrawer = lazy(() => import("@/features/match/MatchDrawer"));

const HalfTimeTalk = lazy(() =>
  import("@/features/match/HalfTimeTalk").then((module) => ({ default: module.HalfTimeTalk })),
);

const LineupBlocked = lazy(() =>
  import("@/features/match/LineupBlocked").then((module) => ({ default: module.LineupBlocked })),
);

const MatchStatsPanel = lazy(() =>
  import("@/features/match/MatchStatsPanel").then((module) => ({
    default: module.MatchStatsPanel,
  })),
);

const MatchReport = lazy(() =>
  import("@/components/game/MatchReport").then((module) => ({ default: module.MatchReport })),
);

/** Half time and the report wait for the end of long minutes. Bring them while
 * there is a connection: without them the match could not go on or be saved. */
function keepWhatTheMatchNeeds() {
  return Promise.allSettled([
    import("@/features/match/HalfTimeTalk"),
    import("@/components/game/MatchReport"),
  ]);
}

function prematchIntroEnabled(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) !== "off";
  } catch {
    return true;
  }
}

function storePrematchIntro(on: boolean) {
  try {
    localStorage.setItem(INTRO_KEY, on ? "on" : "off");
  } catch {
    /* armazenamento indisponível: a preferência vale só para esta sessão */
  }
}

function buildOpponent(clubId: string): TeamSetup {
  // `buildTeamSetup` já usa clube seguro (nunca estoura com id fora do
  // catálogo) e entrega o elenco enriquecido com salário/valor/potencial.
  return buildTeamSetup(clubId, "4-3-3", 2, 1);
}

export function MatchPage() {
  useCinematicPreload();
  const { career: ready, settling, update, isLoading } = useCareer();
  const navigate = useNavigate();
  const words = matchScreenMessages(useT().lang);
  const latest = ready ?? settling;
  const [playing, setPlaying] = useState(latest);
  const [over, setOver] = useState(false);
  const career = careerOnScreen(playing, latest, { loading: isLoading, over });
  if (career !== playing) setPlaying(career);

  if (!career) {
    const waiting = (
      <main>
        <MatchLoading career />
      </main>
    );
    // The empty state has its own download. Ask for it only once it is known
    // that there is no career, never in competition with the save itself.
    if (isLoading) return waiting;
    return (
      <Suspense fallback={waiting}>
        <NoCareer hint={words.noCareer} />
      </Suspense>
    );
  }

  // Sacked before this match, there is no team to lead. A sack that comes with its
  // result finds the career it began with, and leaves the report on the screen.
  if (career.sacked) {
    return (
      <main className="flex min-h-dvh flex-col justify-center px-6">
        <Suspense fallback={<MatchLoading career />}>
          <NoClub />
        </Suspense>
      </main>
    );
  }

  const fixture = nextFixture(career);
  // A week without a match is not the end of the season; that page knows the way on.
  if (restsThisRound(career)) return <Navigate to="/pre-jogo" replace />;
  if (!fixture) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3">
        <h1 className="font-display text-2xl">{words.seasonOver}</h1>
        <Link to="/league" className="text-primary underline">
          {words.toTable}
        </Link>
      </main>
    );
  }

  return (
    <LiveMatch
      career={career}
      latest={latest ?? career}
      update={update}
      onSaved={() => setOver(true)}
      navigate={navigate}
    />
  );
}

const QUALITY_STEPS: readonly Quality[] = ["baixa", "media", "alta"];
const MATCH_SPEEDS = [1, 2, 4, 8] as const;
/** One notice, however many times a stopped match is asked to skip. */
const STOPPED_NOTICE = "match-stopped";

function nextMatchSpeed(current: number) {
  const index = MATCH_SPEEDS.indexOf(current as (typeof MATCH_SPEEDS)[number]);
  return MATCH_SPEEDS[(index + 1 + MATCH_SPEEDS.length) % MATCH_SPEEDS.length]!;
}

function LiveMatch({
  career,
  latest,
  update,
  onSaved,
  navigate,
}: {
  /** The save the match began with. It stays the same object until the end. */
  career: CareerState;
  /** The save as it is now: the round is added to this one. */
  latest: CareerState;
  update: (s: CareerState) => boolean;
  onSaved: () => void;
  navigate: ReturnType<typeof useNavigate>;
}) {
  const fixture = nextFixture(career)!;
  const isHome = fixture.home === career.clubId;
  const supporters = useMemo(() => matchdaySupporters(career, isHome), [career, isHome]);
  const myClub = safeClub(career.clubId);
  const oppId = isHome ? fixture.away : fixture.home;

  const setups = useMemo(() => {
    const mySquad = Object.values(career.players);
    const mySetup: TeamSetup = {
      clubId: myClub.id,
      name: myClub.name,
      short: myClub.short,
      primary: myClub.primary,
      secondary: myClub.secondary,
      players: career.lineup.map((id) => career.players[id]!).filter(Boolean),
      tactics: career.tactics,
      bench: career.bench.map((id) => career.players[id]!).filter(Boolean),
      morale: Math.round(
        mySquad.reduce((s, p) => s + (p.morale ?? 70), 0) / Math.max(1, mySquad.length),
      ),
      cpu: false,
    };
    const oppSetup = sandboxRivalSetup(career, buildOpponent(oppId));
    return {
      home: isHome ? mySetup : oppSetup,
      away: isHome ? oppSetup : mySetup,
      seed: `${career.clubId}-${career.round}`,
      rulesRevision: career.matchRulesRevision ?? 1,
    };
  }, [career, isHome, myClub, oppId]);
  const lineupError = useMemo(
    () =>
      (getMatchEligibilityFailure(setups.home) ?? getMatchEligibilityFailure(setups.away))?.code ??
      null,
    [setups],
  );
  const sim = useMemo(() => new WorkerMatchView(setups.home, setups.away), [setups]);

  const mySide = isHome ? "home" : "away";
  const { t, lang } = useT();
  const words = matchScreenMessages(lang);
  const langRef = useRef(lang);
  langRef.current = lang;
  const [speed, setSpeed] = useState(1);
  const [pausedManually, setPaused] = useState(false);
  const [camera, setCamera] = useState<CameraMode>(() => getBroadcastPreferences().camera);
  const [showStats, setShowStats] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelVisited, setPanelVisited] = useState(false);
  const panelTrigger = useRef<HTMLButtonElement>(null);
  const panelClose = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!panelOpen) return;
    panelClose.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        (event.target instanceof HTMLElement && event.target.closest("[role='dialog']"))
      )
        return;
      setPanelOpen(false);
      panelTrigger.current?.focus();
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [panelOpen]);
  /** gaveta lateral: loja ou chat sem sair da partida (o jogo pausa) */
  const [drawer, setDrawer] = useState<{
    panel: "store" | "chat";
    open: boolean;
    trigger: HTMLButtonElement;
  } | null>(null);
  function openDrawer(panel: "store" | "chat", trigger: HTMLButtonElement) {
    setDrawer({ panel, open: true, trigger });
  }
  const [narrationSettingsOpen, setNarrationSettingsOpen] = useState(false);
  const paused = pausedManually || drawer?.open === true || narrationSettingsOpen;
  const [done, setDone] = useState(false);
  const [postMatchStep, setPostMatchStep] = useState<number | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  /** Which of my goals the special moment card has told. */
  const [goalTold, setGoalTold] = useState(0);
  const saving = useRef({ latest, update });
  saving.current = { latest, update };
  /** sequência imersiva (vestiário → camisas → túnel → apito) antes do pontapé */
  const [opening] = useState(() => (prefersReducedMotion() ? "off" : ceremonyMode()));
  const [introStep, setIntroStep] = useState(() =>
    opening === "full" && prematchIntroEnabled() ? 0 : -1,
  );
  const introActive = introStep >= 0 && introStep < PREMATCH_SCENE_IDS.length;
  /** cerimônia 3D (entorno → túnel → hino → mosaico → sorteio) após as cutscenes */
  const [ceremony, setCeremony] = useState(() => opening !== "off");
  const ceremonyActive = ceremony && !introActive;
  const narrCursorRef = useRef(0);
  const [snap, setSnap] = useState<Snap>(() => snapshot(sim));
  const [quality, setQuality] = useState<Quality>(() => detectQuality() as Quality);
  const controllerRef = useRef<LiveMatchController | null>(null);
  const qualityTouched = useRef(false);
  const qualityTrendRef = useRef<MatchQualityTrend>({ slow: 0, healthy: 0 });

  const chooseCamera = useCallback((next: CameraMode) => {
    setCamera(next);
    setBroadcastPreferences({ camera: next, directorAuto: next === "director" });
  }, []);

  useEffect(
    () => () => {
      void import("@/game/camera-interaction").then((m) => m.resetCameraInteraction());
    },
    [],
  );

  const chooseQuality = useCallback((preference: QualityPref) => {
    qualityTouched.current = preference !== "auto";
    if (preference === "auto") {
      setQuality(detectQuality() as Quality);
      void detectQualityByGpu().then((next) => {
        if (!qualityTouched.current) setQuality(next as Quality);
      });
      return;
    }
    setQuality((preference === "cinema" ? "alta" : preference) as Quality);
  }, []);

  // Ajuste fino pela placa de vídeo real, logo depois do primeiro quadro.
  // Se o jogador já mexeu no nível gráfico, a escolha dele manda.
  useEffect(() => {
    let alive = true;
    void detectQualityByGpu().then((q) => {
      if (alive && !qualityTouched.current) setQuality(q as Quality);
    });
    return () => {
      alive = false;
    };
  }, []);

  const speedRef = useRef(speed);
  speedRef.current = speed;
  const pausedRef = useRef(paused);
  const [halfTalk, setHalfTalk] = useState<TeamTalkKind | null>(null);
  const [halfHeld, setHalfHeld] = useState(false);
  const measurementPhase = matchMeasurementPhase({
    introActive,
    ceremonyActive,
    paused,
    halfHeld,
    done,
    postMatchStep,
    matchPhase: snap.phase,
  });
  const measurementActive = !lineupError && measurementPhase === "match";
  const measurementContextKey = matchMeasurementKey({
    seed: setups.seed,
    home: setups.home.clubId,
    away: setups.away.clubId,
    quality,
    camera,
    speed,
    rulesRevision: setups.rulesRevision,
    phase: measurementPhase,
  });
  useEffect(() => {
    if (!measurementActive) return;
    const timer = window.setTimeout(() => void keepWhatTheMatchNeeds(), 4000);
    return () => window.clearTimeout(timer);
  }, [measurementActive]);
  const measurementActiveRef = useRef(measurementActive);
  measurementActiveRef.current = measurementActive;
  const onRenderedMatchFrame = useCallback(
    (frame: RenderedFrameSample, context: FpsMeasurementContext) => {
      if (measurementActiveRef.current) fpsMeter.recordRenderedFrame(frame.now, context);
    },
    [],
  );
  const visual = useResolvedVisual(setups.home.clubId);
  const qualityChangedAt = useRef(0);
  const qualityCeiling = useRef<Quality | null>(null);
  /** Only true rendered gameplay samples can change the stadium preset.
   * Require repeated evidence so a single shader stall never demotes 60 FPS. */
  useEffect(() => {
    if (!measurementActive || !visual.adaptive || visual.quality !== "auto") {
      qualityTrendRef.current = { slow: 0, healthy: 0 };
      return;
    }
    return fpsMeter.subscribe((sample) => {
      const valid =
        measurementActiveRef.current &&
        !qualityTouched.current &&
        !document.hidden &&
        sample.source === "rendered" &&
        sample.phase === "match" &&
        sample.quality === quality &&
        sample.seconds >= 6 &&
        sample.windowMs !== undefined &&
        Number.isFinite(sample.windowMs) &&
        sample.windowMs >= 6000;
      const outcome = evaluateMatchQuality(quality, sample, qualityTrendRef.current, valid);
      qualityTrendRef.current = outcome.trend;
      if (outcome.quality === quality) return;
      const ceiling = (qualityCeiling.current ??= automaticCeiling());
      if (aboveCeiling(outcome.quality, ceiling)) return;
      // Preserve the existing evidence thresholds in the production engine.
      if (nextAutomaticMatchQuality(sample, quality, valid) !== outcome.quality) return;
      const now = Date.now();
      if (now - qualityChangedAt.current < 12_000) return;
      qualityChangedAt.current = now;
      qualityCeiling.current = ceilingAfter(ceiling, quality, outcome.quality);
      qualityTrendRef.current = { slow: 0, healthy: 0 };
      setQuality(outcome.quality);
      const better = QUALITY_STEPS.indexOf(outcome.quality) > QUALITY_STEPS.indexOf(quality);
      toast.info(better ? words.graphicsRaised : words.graphicsEased);
    });
  }, [measurementActive, quality, visual.adaptive, visual.quality, words]);
  pausedRef.current = paused || introActive || ceremonyActive || halfHeld;
  const { narrating, setNarrating, caption, narratorRef } = useMatchNarration(
    sim,
    pausedRef.current,
  );

  // Narração: consome eventos novos do simulador e fala via Web Speech API.
  useEffect(() => {
    narrCursorRef.current = sim.eventSeq;
  }, [sim]);

  useEffect(() => {
    const n = narratorRef.current;
    if (!n) return;
    const fresh = unreadMatchEvents(sim.events, sim.eventSeq, narrCursorRef.current);
    narrCursorRef.current = Math.max(narrCursorRef.current, sim.eventSeq);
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
      const player = eventPlayer(e);
      const goalDifference = Math.abs(snap.hg - snap.ag);
      const importance =
        snap.minute >= 80 && goalDifference <= 1
          ? "decisive"
          : snap.minute >= 65 && goalDifference <= 2
            ? "pressure"
            : "routine";
      if (ev === "goal" && importance !== "routine" && (e.side === "home" || e.side === "away")) {
        const clubId = (e.side === "home" ? sim.home : sim.away).clubId;
        void import("@/game/goal-anthem").then((m) => m.playGoalAnthem(clubId));
      }
      n.speak(ev, sim[eventTeam(e)].short, {
        minute: e.minute,
        homeGoals: snap.hg,
        awayGoals: snap.ag,
        importance,
        ...(player ? { player } : {}),
      });
    }
  }, [snap, sim, narratorRef]);

  const [skipping, setSkipping] = useState(false);
  const recorderRef = useRef<ReplayRecorder | null>(null);
  const savedRef = useRef(false);
  const storeReplay = useCallback(() => {
    const rec = recorderRef.current;
    if (!rec || savedRef.current) return;
    savedRef.current = true;
    void saveReplay(
      rec.build(
        `${sim.home.short} ${sim.stats.home.goals}-${sim.stats.away.goals} ${sim.away.short}`,
      ),
    );
  }, [sim]);

  useEffect(() => {
    if (lineupError) return;
    recorderRef.current = new ReplayRecorder(sim);
    savedRef.current = false;
    const controller = createLiveMatchController({
      ...setups,
      view: sim,
      onSnapshot: (view) => {
        recorderRef.current?.sample();
        setSnap(snapshot(view));
      },
      onFinished: (view) => {
        setSnap(snapshot(view));
        setSkipping(false);
        setPostMatchStep(0);
      },
      onError: (kind) => {
        // A match that goes on also goes on with its skip.
        if (kind !== "continued") setSkipping(false);
        const text = matchTroubleMessages(langRef.current)[kind];
        if (kind !== "stopped") return void toast.warning(text);
        // Nothing else on this screen leads out of a match without a report.
        toast.warning(text, {
          id: STOPPED_NOTICE,
          duration: Infinity,
          dismissible: false,
          action: {
            label: matchScreenMessages(langRef.current).toClub,
            onClick: () => void navigate({ to: "/club" }),
          },
        });
      },
    });
    controllerRef.current = controller;
    setSkipping(false);
    const onVisibility = () => {
      qualityTrendRef.current = { slow: 0, healthy: 0 };
      controller.pause(shouldPauseMatch(pausedRef.current, false, false, false, document.hidden));
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      controller.dispose();
      controllerRef.current = null;
      toast.dismiss(STOPPED_NOTICE);
    };
  }, [lineupError, navigate, setups, sim]);

  useEffect(
    () =>
      controllerRef.current?.pause(
        shouldPauseMatch(paused, introActive, ceremonyActive, halfHeld, document.hidden),
      ),
    [paused, introActive, ceremonyActive, halfHeld],
  );

  // Intervalo: segura o jogo e abre o papo de vestiário (uma escolha por jogo).
  useEffect(() => {
    if (snap.phase === "half") {
      if (halfTalk === null) setHalfHeld(true);
    } else {
      setHalfHeld(false);
      setHalfTalk(null);
    }
  }, [snap.phase, halfTalk]);

  const chooseTalk = useCallback(
    async (kind: TeamTalkKind) => {
      setHalfTalk(kind);
      setHalfHeld(false);
      await controllerRef.current?.talk(mySide, kind);
      setSnap(snapshot(sim));
    },
    [mySide, sim],
  );
  useEffect(() => controllerRef.current?.setSpeed(speed), [speed]);
  useEffect(() => {
    if (done) storeReplay();
  }, [done, storeReplay]);

  const skip = useCallback(() => {
    setSkipping(true);
    controllerRef.current?.skip();
  }, []);

  const halfHeldRef = useRef(halfHeld);
  useEffect(() => {
    halfHeldRef.current = halfHeld;
  }, [halfHeld]);

  const postMatchActiveRef = useRef(done || postMatchStep !== null);
  postMatchActiveRef.current = done || postMatchStep !== null;
  // Atalhos de teclado
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (introActive || ceremonyActive || e.defaultPrevented) return;
      if (postMatchActiveRef.current) return;
      if (halfHeldRef.current) return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest(
          "input, select, textarea, button, a, [role='dialog'], [contenteditable='true']",
        )
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === "1") setSpeed(1);
      else if (e.key === "2") setSpeed(2);
      else if (e.key === "3") setSpeed(4);
      else if (e.key === "4") setSpeed(8);
      else if (e.key.toLowerCase() === "c") chooseCamera(nextCameraMode(camera));
      else if (e.key.toLowerCase() === "e") setShowStats((s) => !s);
      else if (e.key.toLowerCase() === "s") skip();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [camera, chooseCamera, skip, introActive, ceremonyActive]);

  function finish() {
    const perf = sim
      .playerRatings()
      .filter((r) => r.side === mySide)
      .map((r) => ({
        pid: r.pid,
        goals: r.goals,
        assists: r.assists,
        played: true,
        minutes: r.minutes,
        rating: r.rating,
        yellow: r.yellows,
        red: r.red,
        injuryWeeks: r.injuryWeeks,
      }));
    // Stays locked after a save: a second press would play this score in the next round.
    setAdvancing(true);
    setSaveError(null);
    void saveRound(saving.current.latest, { hg: snap.hg, ag: snap.ag }, perf, (next) =>
      saving.current.update(next),
    )
      .then((next) => {
        if (!next) {
          // The report stays open with its button, so ninety minutes are not lost.
          setSaveError(words.roundRefused);
          setAdvancing(false);
          return;
        }
        onSaved();
        const before = new Set(career.achievements ?? []);
        const unlocked = (next.achievements ?? []).filter((id) => !before.has(id));
        if (unlocked.length > 0) {
          void Promise.all([import("@/game/achievements"), import("@/i18n/achievements-messages")])
            .then(([{ achievementById }, { achievementsMessages }]) => {
              const names = achievementsMessages(lang);
              for (const id of unlocked) {
                const achievement = achievementById(id);
                if (!achievement) continue;
                const title = names[`a_${id}` as keyof typeof names] ?? achievement.title;
                toast.success(fillMessage(words.unlocked, { title }));
              }
            })
            .catch((error: unknown) =>
              reportSilent("match.achievement-notice", error, {
                classification: "degradation",
                feature: "achievements",
              }),
            );
        }
        navigate({ to: "/club" });
      })
      .catch((error: unknown) => {
        setSaveError(words.roundFailed);
        setAdvancing(false);
        reportSilent("match.advance", error, {
          classification: "degradation",
          feature: "match-report",
          phase: "advance",
        });
      });
  }

  function setMentality(v: number) {
    const setup = mySide === "home" ? sim.home : sim.away;
    const tactics = { ...setup.tactics, mentality: v };
    controllerRef.current?.setTactics(mySide, tactics);
    setSnap(snapshot(sim));
  }
  function setPressing(v: number) {
    const setup = mySide === "home" ? sim.home : sim.away;
    const tactics = { ...setup.tactics, pressing: v };
    controllerRef.current?.setTactics(mySide, tactics);
    setSnap(snapshot(sim));
  }

  const myTactics = (mySide === "home" ? sim.home : sim.away).tactics;

  // Substituições ao vivo (até 5)
  // The worker populates and mutates this view after the first render. Derive
  // the roster from each snapshot so an initially empty team cannot stay cached.
  const { onPitch, benchAvailable } = substitutionChoices(
    sim,
    mySide,
    career.bench.map((id) => career.players[id]),
  );
  const subsUsed = sim.subsUsed[mySide];

  async function makeSub(outPid: string, incoming: Player): Promise<boolean> {
    if (subsUsed >= 5) return false;
    const accepted = Boolean(await controllerRef.current?.substitute(mySide, outPid, incoming));
    if (accepted) setSnap(snapshot(sim));
    return accepted;
  }

  if (lineupError)
    return (
      <Suspense fallback={<MatchLoading career />}>
        <LineupBlocked
          code={lineupError}
          starters={(mySide === "home" ? setups.home : setups.away).players}
        />
      </Suspense>
    );

  return (
    <main className="match-interface match-stage relative h-[100dvh] w-full overflow-hidden">
      {introActive || ceremonyActive ? (
        <div className="match-stage absolute inset-0" aria-hidden="true" />
      ) : (
        <Stadium3D
          sim={sim}
          mode={camera}
          quality={quality}
          supporters={supporters}
          venueCapacity={isHome ? career.capacity : undefined}
          paused={!measurementActive}
          showStartupOverlay
          measurementKey={measurementContextKey}
          onRenderedFrame={measurementActive ? onRenderedMatchFrame : undefined}
        />
      )}
      {visual.showFps ? (
        <div className="match-fps pointer-events-none absolute right-3 top-3 z-20">
          <Suspense fallback={null}>
            <FpsPanel
              quality={quality}
              source="rendered"
              active={measurementActive}
              phase={measurementPhase}
              measurementKey={measurementContextKey}
              detail={{ [t("match.camera")]: camera, [t("match.speed")]: speed }}
            />
          </Suspense>
        </div>
      ) : null}

      {narrating && caption ? (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="match-caption pointer-events-none absolute inset-x-3 bottom-36 z-20 mx-auto text-center md:bottom-24"
        >
          {caption}
        </div>
      ) : null}
      {/* Vestiário → camisas → túnel → apito: só começa o jogo ao fim (ou ao pular) */}
      {introActive ? (
        <>
          <Cutscene
            key={PREMATCH_SCENE_IDS[introStep]}
            scene={PREMATCH_SCENE_IDS[introStep]!}
            autoPlay
            look={career.manager?.look ?? FALLBACK_LOOK}
            club={myClub}
            rival={safeClub(oppId)}
            managerName={career.managerName}
            manner={worldFor(career).identity}
            trophies={career.trophies.length}
            narrate
            cinematic
            onDone={() => setIntroStep((s) => (s === introStep ? s + 1 : s))}
            sequenceActions={
              <>
                <button
                  type="button"
                  onClick={() => {
                    setIntroStep(PREMATCH_SCENE_IDS.length);
                    setCeremony(false);
                    setPaused(false);
                  }}
                  className="cutscene-control px-3 text-xs"
                >
                  {words.skipIntro}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    storePrematchIntro(false);
                    setIntroStep(PREMATCH_SCENE_IDS.length);
                    setCeremony(false);
                    setPaused(false);
                  }}
                  className="cutscene-control px-3 text-xs"
                >
                  {words.neverIntro}
                </button>
              </>
            }
          />
        </>
      ) : null}

      {/* cerimônia 3D: o jogo só rola depois dela (ou do pulo) */}
      {ceremonyActive ? (
        <Suspense fallback={<MatchLoading career />}>
          <PrematchCeremony
            short={opening === "short"}
            home={setups.home}
            away={setups.away}
            onDone={() => {
              setCeremony(false);
              setPaused(false);
            }}
          />
        </Suspense>
      ) : null}

      <h1 className="sr-only">
        {fillMessage(words.heading, {
          home: safeClub(fixture.home).name,
          away: safeClub(fixture.away).name,
        })}
      </h1>

      <Scoreboard
        homeId={fixture.home}
        awayId={fixture.away}
        snap={snap}
        paused={paused}
        told={goalTold}
        cheered={mySide}
        freePlay={career.sandbox !== undefined}
      />
      <Feed events={snap.events} />
      <GoalMoments
        match={`${setups.seed}-${career.season}`}
        minute={snap.minute}
        finished={snap.finished}
        side={mySide}
        scorers={sim.scorers}
        name={(mySide === "home" ? sim.home : sim.away).name}
        onTold={setGoalTold}
      />
      <MatchMinimap view={sim} />

      {/* Estatísticas ao vivo — gaveta no celular, painel lateral no desktop */}
      {showStats ? (
        <Suspense
          fallback={
            <p
              role="status"
              className="match-stats-panel absolute right-3 top-[6.75rem] z-30 p-3 text-sm"
            >
              {words.loadingStatistics}
            </p>
          }
        >
          <MatchStatsPanel snap={snap} onClose={() => setShowStats(false)} />
        </Suspense>
      ) : null}

      <SkippingNote skipping={skipping} />
      <p className="sr-only">{words.keys.replaceAll("|", ". ")}</p>
      {/* Barra de transporte sempre visível */}
      <div
        role="toolbar"
        aria-label={t("match.controls")}
        className="match-transport absolute z-20 items-center border border-white/12"
      >
        <button
          onClick={() => setPaused((p) => !p)}
          aria-label={t(paused ? "match.resume" : "match.pause")}
          title={t(paused ? "match.resume" : "match.pause")}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-black active:scale-95 motion-reduce:transform-none"
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <button
          onClick={() => setSpeed((current) => nextMatchSpeed(current))}
          aria-label={fillMessage(words.speedNow, { n: speed })}
          className="h-11 w-11 shrink-0 rounded-full font-display text-xs text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {speed}x
        </button>
        <button
          onClick={() => {
            setShowStats((s) => !s);
            setPanelOpen(false);
          }}
          aria-label={words.statistics}
          title={words.statistics}
          aria-pressed={showStats}
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${showStats ? "bg-white/25 text-white" : "text-white/70 hover:bg-white/10"}`}
        >
          <BarChart3 size={16} />
        </button>
        <BroadcastCockpit
          camera={camera}
          deviceQuality={quality}
          onCameraChange={chooseCamera}
          onQualityPreferenceChange={chooseQuality}
          sim={sim}
          className="match-camera-control"
        />
        <div className="match-transport-secondary">
          <button
            onClick={() => setNarrating((v) => !v)}
            aria-label={t(narrating ? "narration.off" : "narration.on")}
            aria-pressed={narrating}
            className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${narrating ? "text-primary" : "text-white/60 hover:bg-white/10"}`}
          >
            {narrating ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <NarrationSettings
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/90"
            onOpenChange={setNarrationSettingsOpen}
          />
          {career.sandbox ? null : (
            <button
              onClick={(event) => openDrawer("store", event.currentTarget)}
              aria-haspopup="dialog"
              aria-label={words.store}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <ShoppingBag size={16} />
            </button>
          )}
          <button
            onClick={(event) => openDrawer("chat", event.currentTarget)}
            aria-haspopup="dialog"
            aria-label={words.chat}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <MessageCircle size={16} />
          </button>
          <button
            onClick={skip}
            aria-label={t("match.skip")}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <SkipForward size={16} />
          </button>
        </div>
        <button
          ref={panelTrigger}
          onClick={() => {
            setPanelVisited(true);
            setPanelOpen((v) => !v);
            setShowStats(false);
          }}
          aria-label={panelOpen ? words.closeManagement : words.openManagement}
          title={panelOpen ? words.closeManagement : words.openManagement}
          aria-controls="match-control-panel"
          aria-expanded={panelOpen}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <ChevronDown size={16} className={panelOpen ? "" : "rotate-180"} />
        </button>
      </div>

      {/* Loja e chat sem sair da partida */}
      {drawer && (
        <Suspense
          fallback={
            <p role="status" className="sr-only">
              {t("common.loading")}
            </p>
          }
        >
          <MatchDrawer
            open={drawer.open}
            panel={drawer.panel}
            trigger={drawer.trigger}
            onClose={() => setDrawer({ ...drawer, open: false })}
          />
        </Suspense>
      )}

      {/* Painel de controle */}
      <section
        id="match-control-panel"
        aria-label={words.management}
        hidden={!panelOpen}
        className="match-control-panel absolute z-20 space-y-3"
      >
        <div className="match-panel-heading">
          <h2>{words.management}</h2>
          <button
            type="button"
            ref={panelClose}
            aria-label={words.closeManagement}
            onClick={() => {
              setPanelOpen(false);
              panelTrigger.current?.focus();
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div role="group" aria-label={t("match.speed")} className="grid grid-cols-4 gap-2">
          {MATCH_SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              aria-label={fillMessage(words.speedTo, { n: s })}
              aria-pressed={speed === s}
              className="match-panel-choice"
            >
              {s}x
            </button>
          ))}
        </div>

        {panelVisited && (
          <Suspense fallback={<p role="status">{t("common.loading")}</p>}>
            <MatchManagementControls
              myTactics={myTactics}
              setMentality={setMentality}
              setPressing={setPressing}
              subsUsed={subsUsed}
              onPitch={onPitch}
              benchAvailable={benchAvailable}
              onSubstitute={makeSub}
            />
          </Suspense>
        )}

        {/* What the bar has no room for on a phone. */}
        <div className="match-panel-actions">
          <button type="button" onClick={() => setNarrating((v) => !v)} aria-pressed={narrating}>
            {narrating ? <Volume2 size={16} /> : <VolumeX size={16} />}
            {t(narrating ? "narration.off" : "narration.on")}
          </button>
          <button type="button" onClick={skip}>
            <SkipForward size={16} /> {t("match.skip")}
          </button>
          {career.sandbox ? null : (
            <button
              type="button"
              onClick={(event) => openDrawer("store", event.currentTarget)}
              aria-haspopup="dialog"
            >
              <ShoppingBag size={16} /> {words.store}
            </button>
          )}
          <button
            type="button"
            onClick={(event) => openDrawer("chat", event.currentTarget)}
            aria-haspopup="dialog"
          >
            <MessageCircle size={16} /> {words.chat}
          </button>
        </div>
        <ul
          aria-hidden="true"
          className="hidden flex-wrap gap-x-3 text-xs text-muted-foreground md:flex"
        >
          {words.keys.split("|").map((key) => (
            <li key={key} className="whitespace-nowrap">
              {key}
            </li>
          ))}
        </ul>
      </section>

      {postMatchStep !== null && postMatchStep < POSTMATCH_SCENE_IDS.length ? (
        <Cutscene
          key={POSTMATCH_SCENE_IDS[postMatchStep]}
          scene={POSTMATCH_SCENE_IDS[postMatchStep]!}
          look={career.manager?.look ?? FALLBACK_LOOK}
          club={myClub}
          rival={safeClub(oppId)}
          managerName={career.managerName}
          trophies={career.trophies.length}
          narrate
          cinematic
          onDone={() => {
            const next = postMatchStep + 1;
            if (next >= POSTMATCH_SCENE_IDS.length) {
              setPostMatchStep(null);
              setDone(true);
            } else setPostMatchStep(next);
          }}
        />
      ) : null}

      {snap.phase === "half" && halfTalk === null && !done ? (
        <Suspense fallback={null}>
          <HalfTimeTalk
            club={(mySide === "home" ? sim.home : sim.away).short}
            home={snap.hg}
            away={snap.ag}
            onChoose={(kind) => void chooseTalk(kind)}
          />
        </Suspense>
      ) : null}

      {done ? (
        <Suspense fallback={<MatchLoading career />}>
          <MatchReport
            sim={sim}
            homeId={fixture.home}
            awayId={fixture.away}
            mySide={mySide}
            onFinish={finish}
            advancing={advancing}
            error={saveError}
          />
        </Suspense>
      ) : null}
    </main>
  );
}
