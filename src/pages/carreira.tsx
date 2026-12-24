/**
 * Carreira de treinador: cada semana você escolhe o foco do trabalho, vê o
 * efeito no elenco e na diretoria, e a rodada é resolvida. Momentos marcantes
 * abrem cenas 3D (treino, vestiário, sala de troféus, comissão técnica).
 */

import { useEffect, useMemo, useRef, useState } from "react";

import { Clapperboard, Sparkles } from "lucide-react";

import { GameShell } from "@/components/game/GameShell";

import { NoCareer, ScreenHeader, SectionCard, SkeletonRows } from "@/components/game/screen-kit";

import { Crest } from "@/components/game/Crest";

import { Cutscene } from "@/components/game/Cutscene";

import { Button } from "@/components/ui/button";
import { CoachClubOverview } from "@/components/game/coach/CoachClubOverview";
import { CoachDecisionDesk } from "@/components/game/coach/CoachDecisionDesk";
import { CoachWeekPlanner } from "@/components/game/coach/CoachWeekPlanner";
import { CoachLeagueTable } from "@/components/game/coach/CoachLeagueTable";
import { CoachResults } from "@/components/game/coach/CoachResults";
import { summarizeCoachSquad } from "@/game/coach-office";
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

import { DEFAULT_MANAGER_LOOK } from "@/game/manager-profile";
import { SCENE_COLORS } from "@/game/manager-look-options";
import { coachCareerMessages } from "@/i18n/coach-career-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

export function CoachCareerPage() {
  const { lang } = useT();
  const text = coachCareerMessages(lang);
  const { career: ready, settling, saving, update, isLoading } = useCareer();
  // While the save of this page lands the career is on hold: everything stays
  // where it is and no control answers.
  const career = ready ?? settling;
  const [scene, setScene] = useState<string | null>(null);
  const [gallery, setGallery] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [weekFailed, setWeekFailed] = useState(false);
  // With an account the career is back before its copy reaches the cloud, and a
  // change made in between is refused.
  const held = saving || !ready;
  const locked = busy || held;
  // A scene opens once the week is saved, because its choice is saved too, and
  // then stays open until it ends.
  const [onStage, setOnStage] = useState<string | null>(null);
  if (scene !== onStage && !(scene && held)) setOnStage(scene);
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

  if (!career || !squad)
    return isLoading ? (
      <GameShell career={null}>
        <SkeletonRows label={text.loading} />
      </GameShell>
    ) : (
      <NoCareer />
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
      update(w.state);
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
    <GameShell career={career}>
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
              : (effect, reaction) => update(applyChoiceEffect(career, effect, reaction))
          }
          onDone={() => setScene(null)}
        />
      ) : null}

      <div className="coach-office" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="coach-office-header">
          {club ? <Crest club={club} size={56} detail="simple" /> : null}
          <ScreenHeader
            title={text.title}
            description={fillMessage(text.where, {
              season: career.season,
              round: career.round,
              club: club?.name ?? career.clubId,
            })}
          />
          <Button
            variant="outline"
            aria-expanded={gallery}
            aria-controls="coach-scenes"
            disabled={locked}
            onClick={() => setGallery((open) => !open)}
          >
            <Clapperboard aria-hidden="true" /> {text.scenes}
          </Button>
        </header>
        <nav className="coach-office-nav" aria-label={text.areas}>
          <a href="#coach-decisions">{text.decisions}</a>
          <a href="#coach-week">{text.week}</a>
          <a href="#coach-club">{text.club}</a>
          <a href="#coach-table">{text.table}</a>
          <a href="#coach-story">{text.story}</a>
          <a href="#coach-results">{text.results}</a>
        </nav>
        {/* These panels are still written in Portuguese only. */}
        <div lang="pt-BR" className="contents">
          <CoachDecisionDesk
            key={weekKey}
            career={career}
            busy={locked}
            onCommit={(next) => {
              update(next);
              track("decisao_bastidor_confirmada");
            }}
          />
          <CoachWeekPlanner
            key={weekKey}
            career={career}
            busy={locked}
            error={weekFailed ? text.weekFailed : ""}
            onRun={run}
          />
          <CoachClubOverview career={career} squad={squad} />
          <CoachLeagueTable career={career} />
          <section
            id="coach-story"
            className="coach-office-band"
            aria-label={text.story}
            inert={locked || undefined}
          >
            <CareerWorldPanel career={career} update={update} />
          </section>
          <CoachResults career={career} />
        </div>
        {gallery ? (
          <SectionCard id="coach-scenes" className="mt-4 p-4">
            <h2 className="font-display text-xl">{text.gallery}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {fillMessage(text.galleryHint, { seen: seen.size, total: SCENE_LIST.length })}
            </p>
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
                  <span lang="pt-BR">{s.title}</span>
                </Button>
              ))}
            </div>
          </SectionCard>
        ) : null}
      </div>
    </GameShell>
  );
}
