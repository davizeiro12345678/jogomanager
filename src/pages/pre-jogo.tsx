import { Link } from "@tanstack/react-router";
import { Play, TriangleAlert, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useCinematicPreload } from "@/components/game/cinematic/cinematic-loading";
import { Crest } from "@/components/game/Crest";
import { verdictText } from "@/components/game/dashboard/verdict-text";
import { FormPips } from "@/components/game/FormPips";
import { GameShell } from "@/components/game/GameShell";
import { NoClub } from "@/components/game/NoClub";
import { RealClubInfo } from "@/components/game/RealClubInfo";
import type { FormLetter } from "@/components/game/result-words";
import { postSeasonStage } from "@/components/game/post-season-stage";
import { EmptyState, NoCareer, SectionCard } from "@/components/game/screen-kit";
import { OpponentReportCard } from "@/components/game/services/OpponentReportCard";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { Progress } from "@/components/ui/progress";
import { matchReadiness } from "@/game/career-desk";
import { formatFor, livePostSeason } from "@/game/competition-format";
import { CLUBS, getLeague } from "@/game/data/leagues";
import { computeTable, nextFixture, restsThisRound } from "@/game/season";
import { tableDetails } from "@/game/standings";
import type { CareerState, Club } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { competitionMessages } from "@/i18n/competition-messages";
import { dashboardMessages } from "@/i18n/dashboard-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { type PrematchMessages, prematchMessages } from "@/i18n/prematch-messages";
import { useT } from "@/i18n/provider";
import { restWeekMessages } from "@/i18n/rest-week-messages";
import { careerAnalyticsId, claimCareerReturn } from "@/lib/career-analytics-id";
import { useMarkOnboardingVisit } from "@/lib/onboarding-progress";
import "@/components/game/career-file.css";
import "@/components/game/prematch.css";

export function PreMatchPage() {
  const { career: ready, settling, isLoading } = useCareer();
  const career = ready ?? settling;
  const { lang } = useT();
  useMarkOnboardingVisit(career?.clubId, "prematch");
  const season = career?.season;
  useEffect(() => {
    // The home "play next match" shortcut skips the dashboard; count that return too.
    if (season === undefined) return;
    const careerId = careerAnalyticsId();
    if (!claimCareerReturn("coach", careerId)) return;
    window.__lovableEvents?.track?.("project.career_returned", {
      career_type: "coach",
      entry: "pre-jogo",
      season,
      career_id: careerId,
    });
  }, [season]);
  const words = prematchMessages(lang);
  if (!career) return <NoCareer loading={isLoading} hint={words.noCareer} title={words.title} />;
  return (
    <GameShell career={career}>
      <div className="file-page prematch" lang={featureMessageLanguage(lang)} dir="ltr">
        {career.sacked ? <NoClub /> : <PreMatch career={career} words={words} />}
      </div>
    </GameShell>
  );
}

/** The league keeps every club's scores; the career's own list has only yours. */
const formFor = (career: CareerState, clubId: string) =>
  tableDetails(career.fixtures, clubId).form.map(({ result }) => result as FormLetter);

/** Who plays whom, whether the eleven are fit, and the way onto the pitch. */
function PreMatch({ career, words }: { career: CareerState; words: PrematchMessages }) {
  // aquece o motor das cenas antes do clique em "Jogar"
  useCinematicPreload();
  const { lang } = useT();
  const codes = usePositionCodes();
  const fixture = nextFixture(career);
  const home = fixture ? CLUBS[fixture.home] : undefined;
  const away = fixture ? CLUBS[fixture.away] : undefined;

  if (restsThisRound(career)) {
    const rest = restWeekMessages(lang);
    const title = fillMessage(rest.title, { n: career.round });
    return (
      <>
        <h1 className="sr-only">{title}</h1>
        <EmptyState
          title={title}
          hint={rest.hint}
          action={
            <Link to="/temporada-automatica" className={buttonVariants()}>
              {rest.go}
            </Link>
          }
        />
      </>
    );
  }
  if (!fixture || !home || !away) {
    return (
      <>
        <h1 className="sr-only">{words.over}</h1>
        <EmptyState
          title={words.over}
          hint={words.overHint}
          action={
            <Link to="/league" className={buttonVariants()}>
              {words.table}
            </Link>
          }
        />
      </>
    );
  }

  const readiness = matchReadiness(career);
  const cannotPlay = ["out", "short", "keeper"].includes(readiness.verdict);
  const out = new Set(readiness.out.map((p) => p.id));
  const tired = new Set(readiness.tired.map((p) => p.id));
  const table = computeTable(career);
  const lineup = career.lineup.map((id) => career.players[id]).filter((p) => p !== undefined);
  const star = lineup.reduce<(typeof lineup)[number] | undefined>(
    (top, p) => (top && top.ovr >= p.ovr ? top : p),
    undefined,
  );
  const team = (club: Club, side: string) => {
    const form = formFor(career, club.id);
    // The rival of a knock-out comes from another group.
    const group = fixture.stage
      ? Object.values(livePostSeason(career)?.groups ?? {}).find((rows) =>
          rows.some((row) => row.clubId === club.id),
        )
      : undefined;
    // Before the first match the table is only the alphabet.
    const place =
      form.length || group ? (group ?? table).findIndex((row) => row.clubId === club.id) + 1 : 0;
    return (
      <div className="prematch-team">
        <Crest club={club} size={88} />
        <h2>{club.name}</h2>
        <p>
          {side} ·{" "}
          {place > 0
            ? fillMessage(group ? words.groupPlace : words.place, { n: place })
            : words.noPlace}
        </p>
        {form.length ? (
          <FormPips form={form} label={fillMessage(words.last, { name: club.name })} />
        ) : null}
      </div>
    );
  };

  const stage = fixture.stage
    ? [
        postSeasonStage(competitionMessages(lang), career.leagueId, fixture.stage),
        fixture.leg === 2 ? words.secondLeg : words.firstLeg,
      ].join(" · ")
    : undefined;

  return (
    <>
      <section className="prematch-hero" aria-labelledby="prematch-title">
        <p className="prematch-round">
          {stage
            ? `${formatFor(career.leagueId)?.name ?? getLeague(career.leagueId).name} · ${stage}`
            : `${getLeague(career.leagueId).name} · ${fillMessage(words.round, { n: fixture.round })}`}
        </p>
        <h1 id="prematch-title" className="sr-only">
          {fillMessage(words.against, { home: home.name, away: away.name })}
        </h1>
        <div className="prematch-versus">
          {team(home, words.hosts)}
          <span aria-hidden="true">×</span>
          {team(away, words.visits)}
        </div>
        <div className="prematch-strength">
          <span aria-hidden="true">{home.strength}</span>
          <Progress
            value={home.strength}
            max={home.strength + away.strength}
            aria-label={words.strength}
            valueText={fillMessage(words.strengthText, {
              home: home.name,
              a: home.strength,
              away: away.name,
              b: away.strength,
            })}
          />
          <span aria-hidden="true">{away.strength}</span>
        </div>
        {readiness.verdict === "ready" ? null : (
          <Alert variant="warning">
            <TriangleAlert aria-hidden="true" />
            <AlertContent>{verdictText(readiness, dashboardMessages(lang))}</AlertContent>
          </Alert>
        )}
        <div className="prematch-actions">
          <Link
            to="/match"
            className={buttonVariants({ size: "lg" })}
            onClick={() =>
              window.__lovableEvents?.track?.("project.match_started", {
                career_id: careerAnalyticsId(),
                mode: "career",
                entry: "match_preparation",
              })
            }
          >
            <Play aria-hidden="true" />
            {words.enter}
          </Link>
          <Link
            to="/squad"
            className={buttonVariants({ variant: cannotPlay ? "secondary" : "outline" })}
          >
            {words.squad}
          </Link>
          <Link to="/tactics" className={buttonVariants({ variant: "outline" })}>
            {words.tactics}
          </Link>
        </div>
      </section>

      <Narration
        home={home}
        away={away}
        round={fixture.round}
        stage={stage}
        clubId={career.clubId}
        words={words}
      />

      <div className="file-stack file-pair">
        <SectionCard title={words.starters}>
          <ol className="file-rows">
            {lineup.map((p) => (
              <li key={p.id}>
                <span className="file-pip">{p.number}</span>
                <span className="min-w-0 flex-1">
                  {p.name}{" "}
                  {out.has(p.id) ? (
                    <span className="file-tag tone-bad">{words.out}</span>
                  ) : tired.has(p.id) ? (
                    <span className="file-tag tone-warn">
                      {fillMessage(words.tired, { n: Math.round(p.condition) })}
                    </span>
                  ) : null}
                  {p === star ? (
                    <span className="file-tag tone-good">
                      {p.goals ? fillMessage(words.starGoals, { n: p.goals }) : words.star}
                    </span>
                  ) : null}
                </span>
                <small>{codes[p.pos]}</small>
                <strong className="hud-num">{Math.round(p.ovr)}</strong>
              </li>
            ))}
          </ol>
        </SectionCard>
        <div className="file-stack content-start">
          <OpponentReportCard career={career} />
          <RealClubInfo name={home.name} />
          <RealClubInfo name={away.name} />
        </div>
      </div>
    </>
  );
}

function Narration({
  home,
  away,
  round,
  stage,
  clubId,
  words,
}: {
  home: Club;
  away: Club;
  round: number;
  /** Of a knock-out match, which is not a round of the league. */
  stage: string | undefined;
  clubId: string;
  words: PrematchMessages;
}) {
  // The voice only speaks Portuguese, and only announces rounds.
  const spoken = useT().lang.startsWith("pt") && !stage;
  const [muted, setMuted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!spoken) return;
    let cancelled = false;
    (async () => {
      try {
        const { narratePrematch } = await import("@/lib/tts.functions");
        const r = await narratePrematch({ data: { home: home.id, away: away.id, round } });
        if (cancelled || !r.ok) return;
        const audio = new Audio(r.audio);
        audioRef.current = audio;
        // Over, there is nothing left to silence.
        audio.addEventListener("ended", () => setPlaying(false));
        await audio.play();
        if (!cancelled) setPlaying(true);
      } catch {
        // The words stay on screen; the voice is optional.
      }
    })();
    return () => {
      cancelled = true;
      audioRef.current?.pause();
      setPlaying(false);
    };
  }, [home.id, away.id, round, clubId, spoken]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  const Icon = muted ? VolumeX : Volume2;
  return (
    <div className="prematch-narration">
      <p>
        <strong>{words.narration}:</strong>{" "}
        {stage
          ? fillMessage(words.callStage, { stage, home: home.name, away: away.name })
          : fillMessage(words.call, { n: round, home: home.name, away: away.name })}
      </p>
      {playing ? (
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={() => setMuted((m) => !m)}
          aria-label={muted ? words.soundOn : words.soundOff}
        >
          <Icon aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}
