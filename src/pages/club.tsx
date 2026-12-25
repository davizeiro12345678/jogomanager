import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { ClubHeritagePanel, ClubHonoursPanel } from "@/components/game/ClubHeritagePanel";
import { Crest } from "@/components/game/Crest";
import { DatabaseClubInfo } from "@/components/game/DatabaseClubInfo";
import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { RealClubInfo } from "@/components/game/RealClubInfo";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { StadiumUpgradePreview } from "@/components/game/services/StadiumUpgradePreview";
import { ChangingNumber } from "@/components/ui/changing-number";
import { toneFor } from "@/components/ui/hud-tone";
import { seasonStanding } from "@/game/career-desk";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney, formatWage, wageBill } from "@/game/economy";
import { windowOpen } from "@/game/realMarket";
import { nextFixture } from "@/game/season";
import { useCareer } from "@/hooks/useCareer";
import { clubMessages } from "@/i18n/club-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

/** How the club sees you, who is missing, and the way to each of its areas. */
export function ClubHub() {
  const { career: ready, settling, isLoading } = useCareer();
  const { lang } = useT();
  const words = clubMessages(lang);
  const locale = featureMessageLanguage(lang);
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} hint={words.noCareer} />;

  const club = CLUBS[career.clubId]!;
  const players = Object.values(career.players).filter((p) => p.clubId === career.clubId);
  const standing = seasonStanding(career);
  const fixture = nextFixture(career);
  const atHome = fixture?.home === career.clubId;
  const rival = fixture && CLUBS[atHome ? fixture.away : fixture.home];
  const missing = players.filter((p) => p.injuryWeeks > 0 || p.suspended);
  const areas = [
    ["/finances", words.finances, words.financesHint],
    ["/transfers", words.market, windowOpen(career) ? words.marketOpen : words.marketShut],
    ["/training", words.training, words.trainingHint],
    ["/news", words.news, words.newsHint],
    ["/history", words.history, words.historyHint],
  ] as const;

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head flex items-center gap-4">
          <Crest club={club} size={64} />
          <div className="min-w-0">
            <h1>{club.name}</h1>
            <p>
              {standing.position
                ? `${fillMessage(words.standing, { n: standing.position, points: standing.points })} `
                : null}
              {fillMessage(words.goal, { n: career.objective })}
            </p>
            {rival ? (
              <p>{fillMessage(atHome ? words.nextHome : words.nextAway, { club: rival.name })}</p>
            ) : null}
          </div>
        </header>

        <div className="file-ledger">
          <LedgerEntry
            to="/board"
            label={words.board}
            value={`${Math.round(career.approval)}%`}
            tone={toneFor(career.approval, { good: 55, warn: 35 })}
            hint={words.trust}
          />
          <LedgerEntry
            label={words.fans}
            value={`${Math.round(career.fanApproval)}%`}
            tone={toneFor(career.fanApproval, { good: 55, warn: 35 })}
            hint={words.approval}
          />
          <LedgerEntry
            to="/finances"
            label={words.cash}
            value={
              <ChangingNumber
                value={career.finances.budget}
                format={(value) => formatMoney(value, 1, locale)}
              />
            }
            hint={fillMessage(words.wages, { wages: formatWage(wageBill(players), locale) })}
          />
          <LedgerEntry
            label={words.seats}
            value={career.capacity.toLocaleString(locale)}
            hint={words.seatsHint}
          />
        </div>

        <div className="file-stack">
          <div className="file-stack file-pair items-start">
            <SectionCard title={words.areas}>
              <nav aria-label={words.areas}>
                <ul className="file-rows">
                  {areas.map(([to, title, hint]) => (
                    <li key={to}>
                      <Link to={to} className="flex min-h-11 flex-1 items-center gap-3">
                        <span className="min-w-0 flex-1">
                          <strong>{title}</strong>
                          <small>{hint}</small>
                        </span>
                        <ArrowRight size={16} aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </SectionCard>
            <div className="file-stack">
              {missing.length ? (
                <SectionCard
                  title={words.out}
                  action={
                    <Link to="/squad" className="file-card-link">
                      {words.lineup}
                    </Link>
                  }
                >
                  <ul className="file-rows">
                    {missing.map((p) => (
                      <li key={p.id}>
                        <strong className="min-w-0 flex-1">{p.name}</strong>
                        <span className="file-note">
                          {p.injuryWeeks > 0
                            ? fillMessage(p.injuryWeeks === 1 ? words.injuredOne : words.injured, {
                                n: p.injuryWeeks,
                              })
                            : words.suspended}
                        </span>
                      </li>
                    ))}
                  </ul>
                </SectionCard>
              ) : null}
              <SectionCard title={words.works}>
                <StadiumUpgradePreview career={career} />
                <Link to="/board" className="file-card-link">
                  {words.boardLink}
                </Link>
              </SectionCard>
            </div>
          </div>

          <div className="file-heading">
            <h2>{words.real}</h2>
            <p className="file-note">{words.realHint}</p>
          </div>
          <div className="file-stack file-pair items-start">
            <ClubHeritagePanel clubId={career.clubId} />
            <ClubHonoursPanel clubId={career.clubId} />
            <RealClubInfo name={club.name} />
            <DatabaseClubInfo clubId={club.id} />
          </div>
        </div>
      </div>
    </GameShell>
  );
}
