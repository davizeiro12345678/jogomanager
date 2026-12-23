import "@/components/game/match-interface.css";

import { Link, useNavigate } from "@tanstack/react-router";

// The career navigation shell is only needed when this route has no save.
const NoCareer = lazy(() =>
  import("@/components/game/screen-kit").then((module) => ({ default: module.NoCareer })),
);

import { toast } from "sonner";

import {
  BarChart3,
  ChevronDown,
  FastForward,
  MessageCircle,
  Pause,
  Play,
  ShoppingBag,
  SkipForward,
  Sparkles,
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

import { FpsPanel } from "@/components/game/FpsPanel";

import { fpsMeter, type FpsMeasurementContext } from "@/game/fps-meter";
import { evaluateMatchQuality, type MatchQualityTrend } from "@/game/match-quality-autotune";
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
import { shouldPauseMatch } from "@/game/match-visibility-pause";

import { POSTMATCH_SCENE_IDS, PREMATCH_SCENE_IDS } from "@/content/cutscenes";

import { WorkerMatchView } from "@/game/live-match";

import type { TeamSetup, TeamTalkKind } from "@/game/sim";

import { ReplayRecorder, saveReplay } from "@/game/replay";

import type { NarrationEvent } from "@/game/narrator";

import { useMatchNarration } from "@/hooks/useMatchNarration";

import { NarrationSettings } from "@/components/accessibility/NarrationSettings";

import {
  advanceRoundAsync,
  createLiveMatchController,
  type LiveMatchController,
} from "@/game/simWorkerClient";

import { reportSilent } from "@/lib/silent-errors";

import { detectQuality, detectQualityByGpu } from "@/game/device";

import {
  getBroadcastPreferences,
  setBroadcastPreferences,
  useResolvedVisual,
  type QualityPref,
} from "@/game/visual-settings";

import { nextFixture } from "@/game/season";

import { safeClub } from "@/game/squad";

import { matchdaySupporters, worldFor } from "@/game/career-world";

import { buildTeamSetup } from "@/game/quickMatch";
import { getMatchEligibilityFailure } from "@/game/match-eligibility";

import { useCareer } from "@/hooks/useCareer";

import { useT } from "@/i18n/provider";

import type { CareerState, ManagerLook, Player } from "@/game/types";

import { Feed, Scoreboard } from "@/features/match/MatchHud";
const MatchManagementControls = lazy(() =>
  import("@/features/match/MatchManagementControls").then((module) => ({
    default: module.MatchManagementControls,
  })),
);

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

const PrematchCeremony = lazy(() =>
  import("@/components/game/PrematchCeremony").then((module) => ({
    default: module.PrematchCeremony,
  })),
);

const MatchDrawer = lazy(() => import("@/features/match/MatchDrawer"));

const MatchStatsPanel = lazy(() =>
  import("@/features/match/MatchStatsPanel").then((module) => ({
    default: module.MatchStatsPanel,
  })),
);

const MatchReport = lazy(() =>
  import("@/components/game/MatchReport").then((module) => ({ default: module.MatchReport })),
);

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
  const { career, update, isLoading } = useCareer();
  const navigate = useNavigate();

  if (!career) {
    const waiting = (
      <main>
        <MatchLoading />
      </main>
    );
    // The empty state has its own download. Ask for it only once it is known
    // that there is no career, never in competition with the save itself.
    if (isLoading) return waiting;
    return (
      <Suspense fallback={waiting}>
        <NoCareer hint="Comece uma carreira para disputar os 90 minutos em 3D." />
      </Suspense>
    );
  }

  const fixture = nextFixture(career);
  if (!fixture) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3">
        <h1 className="font-display text-2xl">Temporada concluída.</h1>
        <Link to="/league" className="text-primary underline">
          Ver tabela
        </Link>
      </main>
    );
  }

  return <LiveMatch career={career} update={update} navigate={navigate} />;
}

const MATCH_SPEEDS = [1, 2, 4, 8] as const;

function nextMatchSpeed(current: number) {
  const index = MATCH_SPEEDS.indexOf(current as (typeof MATCH_SPEEDS)[number]);
  return MATCH_SPEEDS[(index + 1 + MATCH_SPEEDS.length) % MATCH_SPEEDS.length]!;
}

function LiveMatch({
  career,
  update,
  navigate,
}: {
  career: CareerState;
  update: (s: CareerState) => void;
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
    const oppSetup = buildOpponent(oppId);
    return {
      home: isHome ? mySetup : oppSetup,
      away: isHome ? oppSetup : mySetup,
      seed: `${career.clubId}-${career.round}`,
      rulesRevision: career.matchRulesRevision ?? 1,
    };
  }, [career, isHome, myClub, oppId]);
  const lineupError = useMemo(() => {
    const failure =
      getMatchEligibilityFailure(setups.home) ?? getMatchEligibilityFailure(setups.away);
    return failure?.message ?? null;
  }, [setups]);
  const sim = useMemo(() => new WorkerMatchView(setups.home, setups.away), [setups]);

  const mySide = isHome ? "home" : "away";
  const { t } = useT();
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
      // Preserve the existing evidence thresholds in the production engine.
      if (nextAutomaticMatchQuality(sample, quality, valid) !== outcome.quality) return;
      const now = Date.now();
      if (now - qualityChangedAt.current < 12_000) return;
      qualityChangedAt.current = now;
      qualityTrendRef.current = { slow: 0, healthy: 0 };
      setQuality(outcome.quality);
      toast.info(`Gráficos em "${outcome.quality}" após desempenho sustentado.`);
    });
  }, [measurementActive, quality, visual.adaptive, visual.quality]);
  pausedRef.current = paused || introActive || ceremonyActive || halfHeld;
  const { narrating, setNarrating, caption, narratorRef } = useMatchNarration(
    sim,
    pausedRef.current,
  );

  // Narração: consome eventos novos do simulador e fala via Web Speech API.
  useEffect(() => {
    narrCursorRef.current = sim.events.length;
  }, [sim]);

  useEffect(() => {
    const n = narratorRef.current;
    if (!n) return;
    const fresh = sim.events.slice(narrCursorRef.current);
    narrCursorRef.current = sim.events.length;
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
      const team =
        e.side === "home" ? sim.home.short : e.side === "away" ? sim.away.short : sim.home.short;
      const player = e.text.match(/'\s+([^.!]+?)(?:\s+faz|\s+finaliza|\s+marca|!|\.)/)?.[1];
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
      n.speak(ev, team, {
        minute: e.minute,
        homeGoals: snap.hg,
        awayGoals: snap.ag,
        importance,
        ...(player ? { player } : {}),
      });
    }
  }, [snap, sim, narratorRef]);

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
        setPostMatchStep(0);
      },
      onError: (message) => toast.warning(message),
    });
    controllerRef.current = controller;
    const onVisibility = () => {
      qualityTrendRef.current = { slow: 0, healthy: 0 };
      controller.pause(shouldPauseMatch(pausedRef.current, false, false, false, document.hidden));
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      controller.dispose();
      controllerRef.current = null;
    };
  }, [lineupError, setups, sim]);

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
    setAdvancing(true);
    void advanceRoundAsync(career, { hg: snap.hg, ag: snap.ag }, perf)
      .then((next) => {
        const before = new Set(career.achievements ?? []);
        const unlocked = (next.achievements ?? []).filter((id) => !before.has(id));
        if (unlocked.length > 0) {
          void import("@/game/achievements")
            .then(({ achievementById }) => {
              for (const id of unlocked) {
                const achievement = achievementById(id);
                if (achievement) toast.success(`Conquista desbloqueada: ${achievement.title}`);
              }
            })
            .catch((error: unknown) =>
              reportSilent("match.achievement-notice", error, {
                classification: "degradation",
                feature: "achievements",
              }),
            );
        }
        update(next);
        navigate({ to: "/club" });
      })
      .catch((error: unknown) => {
        toast.error("Não foi possível concluir a rodada. Tente novamente.");
        reportSilent("match.advance", error, {
          classification: "degradation",
          feature: "match-report",
          phase: "advance",
        });
      })
      .finally(() => setAdvancing(false));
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
  const onPitch = sim.players.filter((p) => p.side === mySide);
  const usedIds = new Set(onPitch.map((p) => p.pid));
  const benchAvailable = career.bench
    .map((id) => career.players[id]!)
    .filter((p) => p && !usedIds.has(p.id) && p.injuryWeeks === 0 && !p.suspended);
  const subsUsed = sim.subsUsed[mySide];

  async function makeSub(outPid: string, incoming: Player): Promise<boolean> {
    if (subsUsed >= 5) return false;
    const accepted = Boolean(await controllerRef.current?.substitute(mySide, outPid, incoming));
    if (accepted) setSnap(snapshot(sim));
    return accepted;
  }

  if (lineupError)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="font-display text-2xl">Partida bloqueada</h1>
        <p role="alert" className="max-w-lg text-muted-foreground">
          {lineupError}
        </p>
        <Link to="/squad" className="text-primary underline">
          Corrigir escalação
        </Link>
      </main>
    );

  return (
    <main className="match-interface relative h-[100dvh] w-full overflow-hidden bg-[#070b12]">
      {introActive || ceremonyActive ? (
        <div className="absolute inset-0 bg-[#070b12]" aria-hidden="true" />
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
          <FpsPanel
            quality={quality}
            source="rendered"
            active={measurementActive}
            phase={measurementPhase}
            measurementKey={measurementContextKey}
            detail={{ [t("match.camera")]: camera, [t("match.speed")]: speed }}
          />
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
      <div className="sr-only" aria-hidden="false">
        <h2>Atalhos de teclado</h2>
        <ul>
          <li>Espaço: Pausar/Retomar</li>
          <li>1, 2, 3, 4: Alterar velocidade</li>
          <li>C: Alternar câmeras</li>
          <li>E: Ver estatísticas</li>
          <li>M: Mostrar/ocultar radar</li>
          <li>S: Pular partida</li>
        </ul>
      </div>

      {/* Vestiário → camisas → túnel → apito: só começa o jogo ao fim (ou ao pular) */}
      {introActive ? (
        <>
          <Cutscene
            key={PREMATCH_SCENE_IDS[introStep]}
            scene={PREMATCH_SCENE_IDS[introStep]!}
            autoPlay
            look={career.manager?.look ?? FALLBACK_LOOK}
            club={myClub}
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
                  Pular para o jogo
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
                  Não mostrar mais
                </button>
              </>
            }
          />
        </>
      ) : null}

      {/* cerimônia 3D: o jogo só rola depois dela (ou do pulo) */}
      {ceremonyActive ? (
        <Suspense fallback={<MatchLoading />}>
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
        {safeClub(fixture.home).name} x {safeClub(fixture.away).name} — partida ao vivo em 3D
      </h1>

      <Scoreboard homeId={fixture.home} awayId={fixture.away} snap={snap} paused={paused} />
      <Feed events={snap.events} />
      <MatchMinimap view={sim} />

      {/* Estatísticas ao vivo — gaveta no celular, painel lateral no desktop */}
      {showStats ? (
        <Suspense
          fallback={
            <p
              role="status"
              className="absolute right-3 top-[6.75rem] z-30 rounded-xl border border-white/15 bg-card/95 p-3 text-sm text-foreground shadow-xl backdrop-blur-xl"
            >
              Carregando estatísticas…
            </p>
          }
        >
          <MatchStatsPanel snap={snap} onClose={() => setShowStats(false)} />
        </Suspense>
      ) : null}

      {/* Barra de transporte sempre visível */}
      <div
        role="toolbar"
        aria-label="Controles da partida"
        className="match-transport absolute z-20 items-center border border-white/12"
      >
        <button
          onClick={() => setPaused((p) => !p)}
          aria-label={paused ? "Retomar partida" : "Pausar partida"}
          title={paused ? "Retomar partida" : "Pausar partida"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-black active:scale-95 motion-reduce:transform-none"
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <button
          onClick={() => setSpeed((current) => nextMatchSpeed(current))}
          aria-label={`Velocidade ${speed}x; ativar para alternar`}
          className="h-11 w-11 shrink-0 rounded-full font-display text-xs text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          {speed}x
        </button>
        <button
          onClick={() => {
            setShowStats((s) => !s);
            setPanelOpen(false);
          }}
          aria-label="Ver estatísticas"
          title="Estatísticas ao vivo"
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
          <button
            onClick={(event) => openDrawer("store", event.currentTarget)}
            aria-haspopup="dialog"
            aria-label="Abrir loja"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ShoppingBag size={16} />
          </button>
          <button
            onClick={(event) => openDrawer("chat", event.currentTarget)}
            aria-haspopup="dialog"
            aria-label="Abrir chat"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white/80 transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <MessageCircle size={16} />
          </button>
          <button
            onClick={skip}
            aria-label="Pular para o fim"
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
          aria-label={panelOpen ? "Fechar controles" : "Abrir controles"}
          title="Táticas e substituições"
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
        aria-label="Gestão da partida"
        hidden={!panelOpen}
        className="match-control-panel absolute z-20 space-y-3"
      >
        <div className="match-panel-heading">
          <h2>Gestão da partida</h2>
          <button
            type="button"
            ref={panelClose}
            aria-label="Fechar gestão da partida"
            onClick={() => {
              setPanelOpen(false);
              panelTrigger.current?.focus();
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-1">
          <button
            onClick={() => setPaused((p) => !p)}
            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-primary px-2 py-1.5 font-display text-xs uppercase tracking-wider text-primary-foreground transition-transform hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95 motion-reduce:transform-none"
          >
            {paused ? <Play size={13} /> : <Pause size={13} />}
            {paused ? "Seguir" : "Pausar"}
          </button>
          {MATCH_SPEEDS.map((s) => (
            <button
              key={s}
              onClick={() => setSpeed(s)}
              aria-label={`Velocidade ${s}x`}
              aria-pressed={speed === s}
              className={`min-w-11 rounded-lg py-1.5 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                speed === s
                  ? "bg-white/25 text-white"
                  : "bg-white/10 text-white/70 hover:bg-white/20"
              }`}
            >
              {s}x
            </button>
          ))}

          <button
            onClick={() => setNarrating((v) => !v)}
            aria-label={t(narrating ? "narration.off" : "narration.on")}
            aria-pressed={narrating}
            className={`grid min-w-11 place-items-center rounded-lg py-1.5 ${narrating ? "bg-primary/30 text-primary" : "bg-white/10 text-white/60"}`}
          >
            {narrating ? <Volume2 size={13} /> : <VolumeX size={13} />}
          </button>
          <button
            onClick={skip}
            aria-label="Pular partida"
            className="grid min-w-11 place-items-center rounded-lg bg-white/10 py-1.5 text-white/80"
          >
            <FastForward size={14} />
          </button>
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

        <button
          onClick={() => {
            setShowStats((s) => !s);
            setPanelOpen(false);
          }}
          className="flex w-full items-center justify-center gap-1 rounded-lg bg-white/10 px-2 py-1.5 text-xs text-white"
        >
          <Sparkles size={12} /> {showStats ? "Ocultar" : "Ver"} estatísticas
        </button>
        <div className="match-panel-actions">
          <button
            type="button"
            onClick={(event) => openDrawer("store", event.currentTarget)}
            aria-haspopup="dialog"
          >
            <ShoppingBag size={16} /> Loja
          </button>
          <button
            type="button"
            onClick={(event) => openDrawer("chat", event.currentTarget)}
            aria-haspopup="dialog"
          >
            <MessageCircle size={16} /> Chat
          </button>
        </div>
        <p className="hidden text-[11px] leading-relaxed text-white/40 md:block">
          Espaço pausa · 1–4 velocidade · C câmera · E estatísticas · S pular
        </p>
      </section>

      {postMatchStep !== null && postMatchStep < POSTMATCH_SCENE_IDS.length ? (
        <Cutscene
          key={POSTMATCH_SCENE_IDS[postMatchStep]}
          scene={POSTMATCH_SCENE_IDS[postMatchStep]!}
          look={career.manager?.look ?? FALLBACK_LOOK}
          club={myClub}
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
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Papo de intervalo"
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0c1322] p-5 shadow-2xl">
            <p className="font-display text-[11px] uppercase tracking-[0.25em] text-amber-300/80">
              Intervalo · vestiário
            </p>
            <h2 className="mt-1 font-display text-xl text-white">
              O que você diz ao {(mySide === "home" ? sim.home : sim.away).short}?
            </h2>
            <p className="mt-1 text-xs text-white/55">
              {snap.hg}–{snap.ag} no placar. Uma escolha por jogo — o time volta diferente.
            </p>
            <div className="mt-4 grid gap-2">
              {(
                [
                  {
                    kind: "motivar",
                    icon: "🔥",
                    label: "Motivar",
                    desc: "+6 moral · +2 fôlego",
                    quote: '"É AGORA! Vamos virar isso juntos!"',
                  },
                  {
                    kind: "cobrar",
                    icon: "😠",
                    label: "Cobrar",
                    desc: "−2 moral · +6 fôlego",
                    quote: '"Quero mais entrega! Ninguém sai vaiado!"',
                  },
                  {
                    kind: "poupar",
                    icon: "🧊",
                    label: "Poupar",
                    desc: "+1 moral · +8 fôlego",
                    quote: '"Cabeça fria, pernas frescas. O jogo é longo."',
                  },
                ] as {
                  kind: TeamTalkKind;
                  icon: string;
                  label: string;
                  desc: string;
                  quote: string;
                }[]
              ).map((opt) => (
                <button
                  key={opt.kind}
                  onClick={() => void chooseTalk(opt.kind)}
                  className="group rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left transition hover:border-amber-300/50 hover:bg-white/10"
                >
                  <span className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">
                      {opt.icon} {opt.label}
                    </span>
                    <span className="text-[11px] text-amber-200/80">{opt.desc}</span>
                  </span>
                  <span className="mt-0.5 block text-xs italic text-white/50">{opt.quote}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {done ? (
        <Suspense fallback={<MatchLoading />}>
          <MatchReport
            sim={sim}
            homeId={fixture.home}
            awayId={fixture.away}
            mySide={mySide}
            onFinish={finish}
            advancing={advancing}
          />
        </Suspense>
      ) : null}
    </main>
  );
}
