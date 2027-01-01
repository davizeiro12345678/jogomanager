import { getRouteApi, Link } from "@tanstack/react-router";
import { ArrowLeft, HeartPulse } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { PlayerCareerGuide } from "@/components/game/athlete/PlayerCareerGuide";
import { PlayerObjectives } from "@/components/game/athlete/PlayerObjectives";
import { Bar } from "@/components/game/athlete/PlayerStats";
import { WeekTab } from "@/components/game/athlete/PlayerWeekTab";
import { TABS, type Tab } from "@/components/game/athlete/player-tabs";
import { Crest } from "@/components/game/Crest";
import { SavedText } from "@/components/game/SavedText";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState, SkeletonRows } from "@/components/ui/content-state";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CLUBS } from "@/game/data/leagues";
import { overall, seasonLength } from "@/game/player-career/engine";
import { playerGuideProgress } from "@/game/player-career/guide-progress";
import type { PlayerCareerState } from "@/game/player-career/types";
import { useAthlete } from "@/hooks/useAthlete";
import { athleteMessages } from "@/i18n/athlete-messages";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { AthleteAway } from "@/features/sandbox/AthleteAway";
import { useSandboxSlot } from "@/hooks/useSandboxSlot";
import { useT } from "@/i18n/provider";
import { claimCareerReturn } from "@/lib/career-analytics-id";
import { leagueCountry } from "@/lib/league-options";
import { downloadAthlete } from "@/lib/player-career-export";
import "@/components/game/athlete.css";

const Route = getRouteApi("/jogador/painel");

const AthleteHero3D = lazy(() =>
  import("@/components/game/players/AthleteHero3D").then((module) => ({
    default: module.AthleteHero3D,
  })),
);

// Non-default panels load only when selected, instead of adding all their UI to the weekly startup.
const PlayerAttributesTab = lazy(() =>
  import("@/components/game/athlete/PlayerAttributesTab").then((module) => ({
    default: module.PlayerAttributesTab,
  })),
);

const PlayerCalendarTab = lazy(() =>
  import("@/components/game/athlete/PlayerCalendarTab").then((module) => ({
    default: module.PlayerCalendarTab,
  })),
);

const PlayerHealthTab = lazy(() =>
  import("@/components/game/athlete/PlayerHealthTab").then((module) => ({
    default: module.PlayerHealthTab,
  })),
);

const NationalTeamTab = lazy(() =>
  import("@/components/game/athlete/PlayerNationalTab").then((module) => ({
    default: module.NationalTeamTab,
  })),
);

const ContractTab = lazy(() =>
  import("@/components/game/athlete/PlayerContractTab").then((module) => ({
    default: module.ContractTab,
  })),
);

const HistoryTab = lazy(() =>
  import("@/components/game/athlete/PlayerHistoryTab").then((module) => ({
    default: module.HistoryTab,
  })),
);

export function AthletePanelPage() {
  return useSandboxSlot() ? <AthleteAway /> : <AthletePanel />;
}

function AthletePanel() {
  const { slot, tab } = Route.useSearch();
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  const athlete = useAthlete(slot);
  const { state } = athlete;
  const hasAthlete = Boolean(state);
  useEffect(() => {
    // An existing athlete reopened in a new browser session counts as a return.
    if (!hasAthlete || !claimCareerReturn("player", `slot-${slot}`)) return;
    window.__lovableEvents?.track?.("project.career_returned", {
      career_type: "player",
      entry: "player_panel",
    });
  }, [hasAthlete, slot]);
  return (
    <main
      className="athlete-shell"
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      style={{ ["--club" as string]: state ? CLUBS[state.clubId]?.primary : undefined }}
    >
      <Link to="/jogador" className="athlete-back">
        <ArrowLeft size={16} aria-hidden="true" />
        {text.back}
      </Link>
      {state ? (
        <Panel {...athlete} state={state} initialTab={tab} />
      ) : (
        <>
          <h1 className="sr-only">{text.back}</h1>
          {state === undefined ? (
            <SkeletonRows label={text.loading} rows={5} />
          ) : (
            <EmptyState
              title={text.empty}
              hint={text.emptyHint}
              action={
                <Link to="/jogador/novo" search={{ slot }} className={buttonVariants()}>
                  {text.create}
                </Link>
              }
            />
          )}
        </>
      )}
    </main>
  );
}

function Panel({
  state,
  commit,
  saveFailed,
  syncError,
  syncConflict,
  resolveWithCloud,
  initialTab,
}: Omit<ReturnType<typeof useAthlete>, "state"> & {
  state: PlayerCareerState;
  initialTab?: Tab | undefined;
}) {
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  const words = athleteMessages(lang);
  const [tab, setTab] = useState<Tab>(initialTab ?? (state.retired ? "historico" : "semana"));
  const [show3d, setShow3d] = useState(false);
  const [resolved, setResolved] = useState<"cloudUsed" | "cloudFailed" | null>(null);
  // What is still pending comes before the answer to an earlier choice.
  const accountNotice = syncConflict
    ? resolved === "cloudFailed"
      ? "cloudFailed"
      : "syncConflict"
    : syncError
      ? "syncPending"
      : resolved;
  // Progress that only the open page has comes before what the account has.
  const syncNotice = saveFailed && !syncConflict ? "saveFailed" : accountNotice;
  const panel = useRef<HTMLDivElement>(null);
  const club = CLUBS[state.clubId];
  const guide = (
    <PlayerCareerGuide
      state={state}
      text={text}
      onOpenTab={(next) => {
        setTab(next);
        requestAnimationFrame(() => panel.current?.focus());
      }}
    />
  );
  const progress = playerGuideProgress(state);
  const learning = progress.completed < progress.total;

  async function switchToCloud() {
    downloadAthlete(state, "backup-antes-de-usar-nuvem");
    setResolved((await resolveWithCloud()) ? "cloudUsed" : "cloudFailed");
  }

  return (
    <>
      <header className="athlete-head athlete-hero">
        {club ? <Crest club={club} size={72} /> : null}
        <div>
          <h1>{state.nickname}</h1>
          <p>
            {words[`pos_${state.position}`]} · {fillMessage(words.years, { n: state.age })} ·{" "}
            {club?.name ?? words.noClub} · {fillMessage(words.shirt, { n: state.shirtNumber })}
          </p>
          <p className="athlete-note">
            {leagueCountry({ country: state.nation }, lang)}
            {state.nationalCaps > 0 ? ` · ${text.caps}` : ""} ·{" "}
            {state.retired
              ? text.ended
              : `${fillMessage(words.season, { season: state.season, week: state.week })}/${seasonLength(state)}`}
          </p>
          <p className="athlete-note">
            {fillMessage(text.potential, {
              low: state.potentialSeenRange[0],
              high: state.potentialSeenRange[1],
            })}
          </p>
        </div>
        <p className="athlete-overall">
          <b>{overall(state)}</b>
          <span>{text.overall}</span>
        </p>
      </header>

      {syncNotice ? (
        <Alert variant={syncConflict || saveFailed ? "warning" : "default"}>
          <AlertContent>
            <p>{text[syncNotice]}</p>
          </AlertContent>
          {syncConflict ? (
            <AskFirst
              label={text.useCloud}
              question={text.useCloudAsk}
              yes={text.useCloudYes}
              no={text.cancel}
              onYes={() => void switchToCloud()}
            />
          ) : null}
        </Alert>
      ) : null}
      {state.injury ? (
        <Alert variant="warning">
          <HeartPulse aria-hidden="true" />
          <AlertContent>
            <SavedText>{state.injury.label}</SavedText>.{" "}
            {fillMessage(text.weeksOut, { n: state.injury.weeksLeft })}
          </AlertContent>
        </Alert>
      ) : null}

      <section className="athlete-bars" aria-label={text.condition}>
        <Bar label={text.energy} value={state.energy} />
        <Bar label={text.form} value={state.form} />
        <Bar label={text.morale} value={state.morale} />
        <Bar label={text.trust} value={state.trust} />
        <Bar label={text.chemistry} value={state.chemistry} />
      </section>
      {learning ? guide : null}

      <Tabs value={tab} onValueChange={(next) => setTab(next as Tab)}>
        <TabsList aria-label={text.areas}>
          {TABS.map((id) => (
            <TabsTrigger key={id} value={id}>
              {text[`tab_${id}`]}
              {id === "contrato" && state.offers.length ? ` (${state.offers.length})` : ""}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent key={tab} value={tab} ref={panel} className="athlete-panel">
          <Suspense fallback={<SkeletonRows rows={4} />}>
            {tab === "semana" && <WeekTab state={state} commit={commit} />}
            {tab === "calendario" && <PlayerCalendarTab state={state} />}
            {tab === "saude" && <PlayerHealthTab state={state} />}
            {tab === "atributos" && <PlayerAttributesTab state={state} />}
            {tab === "selecao" && <NationalTeamTab state={state} />}
            {tab === "contrato" && <ContractTab state={state} commit={commit} />}
            {tab === "noticias" &&
              (state.news.length ? (
                <ul className="athlete-news">
                  {state.news.map((item) => (
                    <li key={item.id} data-tone={item.tone}>
                      <span className="athlete-note">
                        {fillMessage(words.season, { season: item.season, week: item.week })}
                      </span>
                      <SavedText>{item.title}</SavedText>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title={text.noNews} hint={text.noNewsHint} />
              ))}
            {tab === "historico" && <HistoryTab state={state} />}
          </Suspense>
        </TabsContent>
      </Tabs>

      <PlayerObjectives state={state} />
      <section className="athlete-block">
        {show3d ? (
          <Suspense
            fallback={
              <div className="athlete-3d-preview" role="status">
                {words.loading3d}
              </div>
            }
          >
            <AthleteHero3D
              className="athlete-3d-preview"
              athlete={{
                seed: state.seed,
                nickname: state.nickname,
                clubId: state.clubId,
                position: state.position,
                shirtNumber: state.shirtNumber,
                heightCm: state.heightCm,
                weightKg: state.weightKg,
                build: state.build,
                appearance: state.appearance,
                appearanceV1: state.appearanceV1,
              }}
            />
          </Suspense>
        ) : (
          <Button variant="outline" onClick={() => setShow3d(true)}>
            {words.see3d}
          </Button>
        )}
      </section>
      {learning ? null : guide}
    </>
  );
}
