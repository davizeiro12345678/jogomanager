import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Cloud, CloudOff } from "lucide-react";

import { AthleteSlots } from "@/components/game/athlete/AthleteSlots";
import { Crest } from "@/components/game/Crest";
import { Alert, AlertContent } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button-variants";
import { ErrorPanel, SkeletonRows } from "@/components/ui/content-state";
import { bandMessages } from "@/features/sandbox/band-messages";
import FreePlayBand from "@/features/sandbox/FreePlayBand";
import { nextAthleteDecision, summarizeCoachCareer } from "@/game/career-hub";
import { useAthleteSlots } from "@/hooks/useAthlete";
import { useCareer } from "@/hooks/useCareer";
import { useSandboxSlot } from "@/hooks/useSandboxSlot";
import { careersMessages } from "@/i18n/careers-messages";
import { useT } from "@/i18n/context";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import "@/components/game/athlete.css";

function syncState(sync: ReturnType<typeof useCareer>["sync"], signedIn: boolean | null) {
  if (signedIn === false) return "guest";
  return sync === "synced" || sync === "offline" || sync === "pending" || sync === "syncing"
    ? sync
    : "local";
}

export function CareersHub() {
  const { lang } = useT();
  const text = careersMessages(lang);
  const { career, isLoading, signedIn, sync, status, retry } = useCareer();
  const { slots, error } = useAthleteSlots();
  const freePlay = useSandboxSlot();
  const coach = summarizeCoachCareer(career);
  const state = syncState(sync, signedIn);
  const SyncIcon = state === "synced" || state === "syncing" ? Cloud : CloudOff;
  const athlete = slots?.find((item) => item && !item.retired) ?? slots?.find(Boolean) ?? null;
  const decision = athlete ? nextAthleteDecision(athlete) : null;

  return (
    <main className="athlete-shell" lang={featureMessageLanguage(lang)} dir="ltr">
      <Link to="/" className="athlete-back">
        <ArrowLeft size={16} aria-hidden="true" />
        {text.home}
      </Link>
      <header className="athlete-head">
        <h1>{text.title}</h1>
        <p>{text.intro}</p>
        <p className="athlete-note athlete-legend" role="status">
          <SyncIcon size={16} aria-hidden="true" />
          {text[`sync_${state}`]}
        </p>
      </header>
      {freePlay ? <FreePlayBand /> : null}
      {error ? (
        <Alert variant="warning">
          <AlertContent>{text[`err_${error}`]}</AlertContent>
        </Alert>
      ) : null}
      {isLoading || !slots ? (
        <SkeletonRows label={text.loading} rows={4} />
      ) : (
        <>
          {decision && athlete ? (
            <section className="athlete-next" aria-label={text.next}>
              <div>
                <p className="athlete-note">{text.next}</p>
                <h2>{fillMessage(text[`next_${decision.kind}`], { name: athlete.nickname })}</h2>
                <p>{fillMessage(text[`next_${decision.kind}Hint`], { n: decision.n })}</p>
              </div>
              <Link
                to="/jogador/painel"
                search={{ slot: athlete.slot, tab: decision.tab }}
                className={buttonVariants({ size: "lg" })}
              >
                {text.goDecide}
                <ArrowRight aria-hidden="true" />
              </Link>
            </section>
          ) : null}
          <section className="athlete-block">
            <h2>{text.coach}</h2>
            <div
              className="athlete-slot athlete-coach"
              data-empty={!coach || undefined}
              style={{ ["--club" as string]: coach?.club?.primary }}
            >
              {coach ? (
                <>
                  <div className="athlete-slot-head">
                    {coach.club ? <Crest club={coach.club} size={56} /> : null}
                    <div>
                      <h3>{coach.managerName ?? text.coachFallback}</h3>
                      <p>
                        {coach.active ? (coach.club?.name ?? text.unknownClub) : text.coachFree}
                      </p>
                      <p className="athlete-note">
                        {fillMessage(text.coachRound, { season: coach.season, round: coach.round })}
                      </p>
                    </div>
                  </div>
                  <Link
                    to={coach.active ? "/dashboard" : "/board"}
                    className={buttonVariants({ size: "lg" })}
                  >
                    {coach.active ? text.coachContinue : text.coachOffers}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </>
              ) : status === "error" || status === "offline" ? (
                <ErrorPanel
                  title={text.unread}
                  hint={text.unreadHint}
                  retryLabel={text.retry}
                  onRetry={() => void retry()}
                />
              ) : (
                <>
                  <div>
                    <h3>{text.coachEmpty}</h3>
                    <p>{text.coachEmptyHint}</p>
                  </div>
                  <div className="athlete-row">
                    <Link to="/new" className={buttonVariants({ size: "lg" })}>
                      {text.takeClub}
                    </Link>
                    <Link
                      to="/clube/novo"
                      className={buttonVariants({ size: "lg", variant: "outline" })}
                    >
                      {text.foundClub}
                    </Link>
                  </div>
                </>
              )}
            </div>
            {career?.sandbox ? null : (
              <Link to="/sandbox" className="athlete-back">
                {bandMessages(lang).badge}
              </Link>
            )}
          </section>
          <section className="athlete-block">
            <h2>{text.athletes}</h2>
            <AthleteSlots slots={slots} text={text} />
            <Link to="/jogador" className="athlete-back">
              {text.manage}
            </Link>
          </section>
        </>
      )}
    </main>
  );
}
