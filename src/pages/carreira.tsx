/**
 * Carreira de treinador: cada semana você escolhe o foco do trabalho, vê o
 * efeito no elenco e na diretoria, e a rodada é resolvida. Momentos marcantes
 * abrem cenas 3D (treino, vestiário, sala de troféus, comissão técnica).
 */

import { useEffect, useMemo, useRef, useState } from "react";

import { ChevronDown, Sparkles, TriangleAlert } from "lucide-react";

import { GameShell } from "@/components/game/GameShell";

import { NoCareer, SectionCard, SkeletonRows } from "@/components/game/screen-kit";

import { Crest } from "@/components/game/Crest";

import { Cutscene } from "@/components/game/Cutscene";

import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ErrorPanel } from "@/components/ui/content-state";
import { CoachDecisionDesk } from "@/components/game/coach/CoachDecisionDesk";
import { CoachNumbers } from "@/components/game/coach/CoachNumbers";
import { CoachWeekPlanner } from "@/components/game/coach/CoachWeekPlanner";
import { summarizeCoachSquad } from "@/game/coach-office";
import { useSceneScript } from "@/components/game/cinematic/scene-script";
import "@/components/game/coach/coach-office.css";

import { CareerWorldPanel } from "@/components/game/CareerWorldPanel";

import { CLUBS } from "@/game/data/leagues";

import { coachWeekAsync, type WeekActionId } from "@/game/season-mode";

import { CUTSCENES, SCENE_LIST } from "@/content/cutscenes";

import { castFor } from "@/game/cast";

import { applyChoiceEffect } from "@/game/choice-effects";

import { worldFor } from "@/game/career-world";

import { useCareer } from "@/hooks/useCareer";
import { track } from "@/lib/analytics";
import { canMutateCareer } from "@/lib/career-hydration";
import type { CareerState } from "@/game/types";

import { DEFAULT_MANAGER_LOOK } from "@/game/manager-profile";
import { SCENE_COLORS } from "@/game/manager-look-options";
import { coachCareerMessages } from "@/i18n/coach-career-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

export function CoachCareerPage() {
  const { lang } = useT();
  const text = coachCareerMessages(lang);
  const script = useSceneScript(lang);
  const { career: ready, settling, saving, status, update, retry, isLoading } = useCareer();
  // While the save of this page lands the career is on hold: everything stays
  // where it is and no control answers.
  const career = ready ?? settling;
  const [scene, setScene] = useState<string | null>(null);
  const [gallery, setGallery] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [weekFailed, setWeekFailed] = useState(false);
  // With an account the career is back before its copy reaches the cloud, and it
  // is also on screen when the account did not answer. A change is refused then.
  const held = saving || !ready || !canMutateCareer(status);
  const locked = busy || held;
  // The notice stays while the page tries again, with the button that was pressed.
  const [unread, setUnread] = useState(false);
  if (status === "error" ? !unread : unread && status !== "loading") setUnread(!unread);
  /** Where a change was made that the career did not take. */
  const [refused, setRefused] = useState<"desk" | "story" | null>(null);
  const keep = (next: CareerState, place: "desk" | "story") => {
    const kept = update(next);
    setRefused(kept ? null : place);
    return kept;
  };
  // A scene opens once the week is saved, because its choice is saved too, and
  // then stays open until it ends. A week that was taken back takes its scene.
  const [onStage, setOnStage] = useState<string | null>(null);
  if (scene && scene !== onStage && status === "error") setScene(null);
  else if (scene !== onStage && !(scene && held)) setOnStage(scene);
  // The panels of the week start over with each round, and the button that was
  // pressed goes with them. The keyboard goes on from the same part of the page.
  const resume = useRef(false);
  useEffect(() => {
    if (locked || scene || !resume.current) return;
    resume.current = false;
    if (document.activeElement && document.activeElement !== document.body) return;
    const week = document.getElementById("coach-week");
    week?.setAttribute("tabindex", "-1");
    week?.focus({ preventScroll: true });
  }, [locked, scene]);

  const club = career ? CLUBS[career.clubId] : undefined;
  const look = career?.manager?.look ?? DEFAULT_MANAGER_LOOK;

  const squad = useMemo(() => (career ? summarizeCoachSquad(career) : null), [career]);
  const clubPlayers = useMemo(() => squad?.players ?? [], [squad]);
  const captain = squad?.captain;
  const captainName = captain?.name;

  const cast = useMemo(
    () => (career ? castFor(career.clubId, career.season, career.managerName) : null),
    [career],
  );
  const world = useMemo(() => (career ? worldFor(career) : null), [career]);
  const choicePlayer = useMemo(() => {
    if (!captain) return undefined;
    if (scene === "unhappy-knock") {
      const unsettled = clubPlayers
        .filter((player) => player.unhappy || player.morale < 45)
        .sort((a, b) => a.morale - b.morale || b.ovr - a.ovr)[0];
      return unsettled ?? captain;
    }
    if (scene === "doctor-gamble") {
      const injured = clubPlayers
        .filter((player) => player.injuryWeeks > 0)
        .sort((a, b) => b.ovr - a.ovr || b.injuryWeeks - a.injuryWeeks)[0];
      return injured ?? captain;
    }
    return captain;
  }, [captain, clubPlayers, scene]);
  const choiceContext = useMemo(() => {
    if (!captain || !choicePlayer || !world) return undefined;
    const participant = (player: typeof choicePlayer) => ({
      playerId: player.id,
      relationship: world.relationships[player.id],
      personality: player.personality,
    });
    return {
      participants: {
        captain: participant(scene === "unhappy-knock" ? choicePlayer : captain),
        ...(scene === "agent-demands" ? { agent: participant(choicePlayer) } : {}),
        ...(scene === "doctor-gamble" ? { doctor: participant(choicePlayer) } : {}),
      },
    };
  }, [captain, choicePlayer, scene, world]);

  const trouble =
    unread || (!career && status === "offline") ? (
      <ErrorPanel
        title={text.unread}
        hint={status === "loading" ? text.loading : text.unreadHint}
        retryLabel={text.retry}
        onRetry={() => {
          resume.current = true;
          void retry();
        }}
      />
    ) : null;
  if (!career || !squad)
    return trouble || isLoading ? (
      <GameShell career={null}>
        <div lang={featureMessageLanguage(lang)} dir="ltr">
          <h1 className="sr-only">{text.title}</h1>
          {trouble ?? <SkeletonRows label={text.loading} />}
        </div>
      </GameShell>
    ) : (
      <NoCareer />
    );
  const notKept = (
    <Alert variant="destructive" className="my-4">
      <TriangleAlert aria-hidden="true" />
      <AlertContent lang={featureMessageLanguage(lang)}>{text.notKept}</AlertContent>
    </Alert>
  );

  async function run(action: WeekActionId) {
    if (!ready || held || ready.sacked || running.current) return;
    running.current = true;
    resume.current = true;
    setBusy(true);
    setWeekFailed(false);
    try {
      const w = await coachWeekAsync(ready, action);
      if (!w) return;
      if (!update(w.state)) {
        setWeekFailed(true);
        return;
      }
      setRefused(null);
      setPreview(false);
      if (w.scene && CUTSCENES[w.scene]) setScene(w.scene);
    } catch {
      setWeekFailed(true);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const seen = new Set(career.seenScenes ?? []);
  const weekKey = `${career.clubId}-${career.season}-${career.round}`;

  return (
    <GameShell career={career} quiet={Boolean(scene)}>
      {onStage ? (
        <Cutscene
          scene={onStage}
          look={look}
          cinematic
          accent={club?.primary ?? SCENE_COLORS[0]}
          accent2={club?.secondary ?? SCENE_COLORS[1]}
          trophies={career.trophies.length}
          club={club}
          managerName={career.managerName}
          captainName={
            scene === "unhappy-knock" ? (choicePlayer?.name ?? captainName) : captainName
          }
          cast={cast ?? undefined}
          manner={world?.identity}
          choiceContext={choiceContext}
          onEffect={
            preview
              ? undefined
              : (effect, reaction) => void keep(applyChoiceEffect(career, effect, reaction), "desk")
          }
          onDone={() => setScene(null)}
        />
      ) : null}

      <div className="coach-office" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head coach-office-header">
          {club ? <Crest club={club} size={48} detail="simple" /> : null}
          <div className="min-w-0">
            <h1>{text.title}</h1>
            <p>
              {fillMessage(text.where, {
                season: career.season,
                round: career.round,
                club: club?.name ?? career.clubId,
              })}
            </p>
            <button
              type="button"
              className="file-card-link"
              aria-expanded={gallery}
              aria-controls="coach-scenes"
              disabled={locked}
              onClick={() => setGallery((open) => !open)}
            >
              {fillMessage(text.scenesSeen, { seen: seen.size, total: SCENE_LIST.length })}
              <ChevronDown
                size={16}
                aria-hidden="true"
                className={gallery ? "rotate-180" : undefined}
              />
            </button>
          </div>
        </header>
        {gallery ? (
          <SectionCard id="coach-scenes" className="mb-6 p-4">
            <h2 className="font-display text-xl">{text.gallery}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{text.galleryHint}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {SCENE_LIST.map((s) => (
                <Button
                  variant={seen.has(s.id) ? "outline" : "ghost"}
                  disabled={locked}
                  key={s.id}
                  onClick={() => {
                    setPreview(true);
                    setScene(s.id);
                  }}
                  className="h-auto justify-start whitespace-normal text-start"
                >
                  <Sparkles aria-hidden="true" />
                  {script?.say(`#${s.id}`, s.title) ?? s.title}
                </Button>
              ))}
            </div>
          </SectionCard>
        ) : null}
        {trouble ? <div className="my-4">{trouble}</div> : null}
        {refused === "desk" ? notKept : null}
        {/* Two neighbours with one key would leave last week's desk on the page. */}
        <CoachDecisionDesk
          key={`desk-${weekKey}`}
          career={career}
          busy={locked}
          onCommit={(next) => {
            if (keep(next, "desk")) track("decisao_bastidor_confirmada");
          }}
        />
        <CoachWeekPlanner
          key={`week-${weekKey}`}
          career={career}
          busy={locked}
          error={weekFailed ? text.weekFailed : ""}
          onRun={run}
        />
        <CoachNumbers career={career} squad={squad} />
        <section aria-labelledby="coach-story" inert={locked || undefined}>
          <h2 id="coach-story">{text.story}</h2>
          {refused === "story" ? notKept : null}
          <CareerWorldPanel career={career} update={(next) => keep(next, "story")} />
        </section>
      </div>
    </GameShell>
  );
}
