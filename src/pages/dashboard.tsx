import { Link } from "@tanstack/react-router";
import { useEffect, type CSSProperties } from "react";

import { ArrowRight, Play } from "lucide-react";

import type { CareerState } from "@/game/types";

import { CareerCover } from "@/components/game/CareerCover";
import { dashboardMessages } from "@/i18n/dashboard-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { restWeekMessages } from "@/i18n/rest-week-messages";
import { Crest } from "@/components/game/Crest";

import { GameShell } from "@/components/game/GameShell";
import { SavedText } from "@/components/game/SavedText";

import { NoCareer } from "@/components/game/screen-kit";
import { buttonVariants } from "@/components/ui/button-variants";

import { CLUBS, getLeague } from "@/game/data/leagues";
import { matchReadiness, seasonStanding, squadAvailability } from "@/game/career-desk";
import { drillDoneThisRound } from "@/game/training-drills";
import { nextFixture, restsThisRound } from "@/game/season";
import { detectUnhappy } from "@/game/unhappy";
import { recentCareerTitle, selectCareerCoverContext } from "@/game/cinematic-cover";

import { useCareer } from "@/hooks/useCareer";

import { ClubFiles } from "@/components/game/dashboard/ClubFiles";
import { MatchReadiness } from "@/components/game/dashboard/MatchReadiness";
import { SeasonLedger } from "@/components/game/dashboard/SeasonLedger";
import { NextObjectivesCard } from "@/components/game/NextObjectivesCard";
import { FirstMatchGuide } from "@/components/game/FirstMatchGuide";
import { NoClub } from "@/components/game/NoClub";
import { NearViewport } from "@/components/ui/near-viewport";
import { careerAnalyticsId, claimCareerReturn } from "@/lib/career-analytics-id";
import "@/components/game/career-file.css";
import "@/components/game/dashboard/dashboard-page.css";

const loadTeamDesk = () => import("@/components/game/dashboard/TeamDesk");

export function Dashboard() {
  const { career: ready, settling, isLoading } = useCareer();
  // Applying a plan from the board saves the career. Swapping the page for its
  // skeleton meanwhile would throw the reader back to the top.
  const career = ready ?? settling;
  const { lang } = useT();
  if (!career) return <NoCareer loading={isLoading} hint={dashboardMessages(lang).noCareer} />;

  return <TrainerDashboard key={`${career.clubId}:${career.season}`} career={career} />;
}

/**
 * The club file. It opens on one question, "can I play the next match?", and
 * keeps the season underneath as a record to consult.
 */
function TrainerDashboard({ career }: { career: CareerState }) {
  const { lang, t } = useT();
  const words = dashboardMessages(lang);
  const club = CLUBS[career.clubId]!;
  const fixture = nextFixture(career);
  const rest = restsThisRound(career) ? restWeekMessages(lang) : null;
  const homeClub = fixture ? CLUBS[fixture.home] : undefined;
  const awayClub = fixture ? CLUBS[fixture.away] : undefined;

  const players = Object.values(career.players);
  const { injured, available } = squadAvailability(players);
  // The same rule as the dressing room, so both pages give one number.
  const unhappy = detectUnhappy(career).length;
  const drillDone = Boolean(drillDoneThisRound(career));
  const trophy = recentCareerTitle(career);
  const cover = selectCareerCoverContext({
    titleConfirmed: Boolean(trophy),
    injuredCount: injured,
    boardApproval: career.approval,
    drillDone,
    hasNextFixture: Boolean(fixture),
    recentResultsCount: career.results.length,
  });
  // The match is the title itself, and training is a step below it.
  const story = cover.kind !== "stadium" && cover.kind !== "training";

  useEffect(() => {
    // A saved coach career reopened in a new browser session counts as a return.
    const careerId = careerAnalyticsId();
    if (!claimCareerReturn("coach", careerId)) return;
    window.__lovableEvents?.track?.("project.career_returned", {
      career_type: "coach",
      entry: "dashboard",
      season: career.season,
      career_id: careerId,
    });
    // Once per mount of this career's dashboard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <div className="file-top" style={{ "--team-tone": club.primary } as CSSProperties}>
          <CareerCover
            key={club.id + career.round + cover.kind}
            club={club}
            large
            art={
              cover.kind === "office"
                ? "board"
                : cover.kind === "stadium"
                  ? drillDone
                    ? "dressing"
                    : "arrival"
                  : cover.kind
            }
          >
            {homeClub && awayClub ? (
              <div className="jm-match-badges" aria-hidden="true">
                <Crest club={homeClub} size={106} detail="full" />
                <span>×</span>
                <Crest club={awayClub} size={106} detail="full" />
              </div>
            ) : null}
            <div className="file-cover">
              <p className="file-cover-date">
                {fixture ? `${words.nextMatch} · ` : ""}
                {t("shell.season")} {career.season}
                {fixture || rest ? ` · ${t("shell.round")} ${career.round}` : ""}
              </p>
              <h1>
                {homeClub && awayClub ? (
                  <>
                    <span aria-hidden="true">
                      {homeClub.short} × {awayClub.short}
                    </span>
                    <span className="sr-only">
                      {homeClub.name} × {awayClub.name}
                    </span>
                  </>
                ) : (
                  club.name
                )}
              </h1>
              <p>
                {homeClub && awayClub
                  ? `${homeClub.name} × ${awayClub.name} · ${fixture?.home === career.clubId ? words.home : words.away} · ${getLeague(career.leagueId).name}`
                  : rest
                    ? `${fillMessage(rest.title, { n: career.round })}. ${rest.hint}`
                    : `${words.seasonOver}. ${words.seasonOverHint}`}
              </p>
              {trophy ? (
                <p className="file-cover-story">
                  {trophy.name} · {t("shell.season")} {trophy.season}
                </p>
              ) : story ? (
                <p className="file-cover-story">
                  <SavedText>{cover.headline}</SavedText>
                </p>
              ) : null}
              <div className="file-cover-actions">
                {fixture ? (
                  <Link to="/pre-jogo" className={buttonVariants({ size: "lg" })}>
                    <Play aria-hidden="true" />
                    {words.play}
                  </Link>
                ) : rest ? (
                  <Link to="/temporada-automatica" className={buttonVariants({ size: "lg" })}>
                    {rest.go}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                ) : (
                  <Link to="/league" className={buttonVariants({ size: "lg" })}>
                    {words.review}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                )}
                {story && cover.ctaTo !== "/league" ? (
                  <Link to={cover.ctaTo} className="file-cover-link">
                    <SavedText>{cover.ctaLabel}</SavedText>
                  </Link>
                ) : null}
                <Link to="/jogador" className="file-cover-link">
                  {words.player}
                </Link>
              </div>
            </div>
          </CareerCover>
          {fixture ? (
            <MatchReadiness
              career={career}
              readiness={matchReadiness(career)}
              drillDone={drillDone}
              unhappy={unhappy}
              words={words}
            />
          ) : null}
        </div>

        <FirstMatchGuide career={career} />

        <div className="file-heading">
          <h2>{words.seasonTitle}</h2>
          <Link to="/club" className="file-card-link">
            {words.clubFile}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
        <SeasonLedger
          career={career}
          standing={seasonStanding(career)}
          available={available}
          locale={featureMessageLanguage(lang)}
          words={words}
        />
        <NextObjectivesCard career={career} />
        <NearViewport className="my-8 min-h-[36rem]" load={loadTeamDesk} props={{ career }} />
        <ClubFiles career={career} unhappy={unhappy} words={words} />
      </div>
    </GameShell>
  );
}
