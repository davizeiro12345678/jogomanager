import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useId } from "react";

import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { NoClub } from "@/components/game/NoClub";
import { attentionText } from "@/components/game/record/attention-text";
import { clubAttention, TRUST } from "@/components/game/record/club-attention";
import { FoldedMore } from "@/components/game/record/FoldedMore";
import { NoCareer, PrimaryLink, SectionCard } from "@/components/game/screen-kit";
import { StadiumUpgradePreview } from "@/components/game/services/StadiumUpgradePreview";
import { ChangingNumber } from "@/components/ui/changing-number";
import { toneClass, toneFor } from "@/components/ui/hud-tone";
import { NearViewport } from "@/components/ui/near-viewport";
import { seasonStanding } from "@/game/career-desk";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney, formatWage, wageBill } from "@/game/economy";
import { nextFixture } from "@/game/season";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { clubAttentionMessages } from "@/i18n/club-attention-messages";
import { clubMessages } from "@/i18n/club-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

const loadRealWorld = () => import("@/components/game/record/ClubRealWorld");

/** What the club needs from you, the most urgent first, and how it stands. */
export function ClubHub() {
  const { career: ready, settling, isLoading } = useCareer();
  const { lang } = useT();
  const words = clubMessages(lang);
  const own = clubAttentionMessages(lang);
  const locale = featureMessageLanguage(lang);
  const id = useId();
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} hint={words.noCareer} />;
  // What he would change here belongs to a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  const club = CLUBS[career.clubId]!;
  const players = Object.values(career.players).filter((p) => p.clubId === career.clubId);
  const standing = seasonStanding(career);
  const [first, ...others] = clubAttention(career).map((item) => ({
    ...attentionText(item, career, lang),
    tone: item.tone,
  }));

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head flex items-center gap-4">
          <Crest club={club} size={64} />
          <div className="min-w-0">
            <h1>{club.name}</h1>
            <p>
              {standing.started && standing.position
                ? `${fillMessage(words.standing, { n: standing.position, points: standing.points })} `
                : null}
              {fillMessage(words.goal, { n: career.objective })}
            </p>
          </div>
        </header>

        {first ? (
          <section className={`file-decision ${toneClass[first.tone]}`} aria-labelledby={id}>
            <div>
              <h2 id={id}>{first.title}</h2>
              <p>{first.body}</p>
            </div>
            <div className="file-decision-actions">
              <PrimaryLink to={first.to}>{first.does}</PrimaryLink>
            </div>
          </section>
        ) : (
          <NothingPending career={career} />
        )}

        <div className="file-ledger">
          <LedgerEntry
            to="/board"
            label={words.board}
            value={`${Math.round(career.approval)}%`}
            tone={toneFor(career.approval, TRUST)}
            hint={words.trust}
          />
          <LedgerEntry
            label={words.fans}
            value={`${Math.round(career.fanApproval)}%`}
            tone={toneFor(career.fanApproval, TRUST)}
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

        <div className={others.length ? "file-stack file-pair items-start" : "file-stack"}>
          {others.length ? (
            <SectionCard title={own.pending}>
              <ul className="file-rows">
                {others.map((item) => (
                  <li key={item.title}>
                    <Link to={item.to} className="flex min-h-11 flex-1 items-center gap-3">
                      <span className="min-w-0 flex-1">
                        <strong>{item.title}</strong>
                        <small>{item.body}</small>
                      </span>
                      <ArrowRight size={16} aria-hidden="true" className="shrink-0" />
                    </Link>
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

        <div className="mt-8">
          <FoldedMore title={words.real} hint={words.realHint}>
            <NearViewport
              className="min-h-24"
              load={loadRealWorld}
              props={{ clubId: club.id, name: club.name }}
            />
          </FoldedMore>
        </div>
      </div>
    </GameShell>
  );
}

/** A quiet club is good news, and the next match is what comes after it. */
function NothingPending({ career }: { career: CareerState }) {
  const { lang } = useT();
  const words = clubMessages(lang);
  const own = clubAttentionMessages(lang);
  const id = useId();
  const fixture = nextFixture(career);
  const atHome = fixture?.home === career.clubId;
  const rival = fixture && CLUBS[atHome ? fixture.away : fixture.home];
  return (
    <section className="file-decision tone-good" aria-labelledby={id}>
      <div>
        <h2 id={id}>{own.calm}</h2>
        <p>
          {rival
            ? fillMessage(atHome ? words.nextHome : words.nextAway, { club: rival.name })
            : own.calmOff}
        </p>
      </div>
      <div className="file-decision-actions">
        {rival ? (
          <PrimaryLink to="/pre-jogo">{own.prematch}</PrimaryLink>
        ) : (
          <PrimaryLink to="/league">{own.table}</PrimaryLink>
        )}
      </div>
    </section>
  );
}
