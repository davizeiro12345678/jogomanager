import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { type CareerChangeRequest, ConfirmChange } from "@/components/game/ConfirmChange";
import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { EmptyState, NoCareer, SectionCard } from "@/components/game/screen-kit";
import { Button } from "@/components/ui/button";
import { toneFor } from "@/components/ui/hud-tone";
import { useListMotion } from "@/components/ui/use-list-motion";
import { resign, takeJob, upgradeStaff } from "@/game/career";
import { seasonStanding } from "@/game/career-desk";
import { staffUpgradeCost } from "@/game/career-staff";
import { CLUBS, getLeague } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import { staffBill, staffCost } from "@/game/events";
import type { JobOffer, Staff } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { boardMessages } from "@/i18n/board-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

const ROLES = [
  "assistente",
  "preparador",
  "medico",
  "olheiro",
] as const satisfies readonly (keyof Staff)[];
const TOP_LEVEL = 5;
const riskOf = (pressure: number) => (pressure >= 80 ? "bad" : pressure >= 50 ? "warn" : "good");

/** What the board thinks of you, who works with you, and who wants you. */
export function BoardPage() {
  const { career: ready, settling, isLoading, saving, update } = useCareer();
  const { lang } = useT();
  const words = boardMessages(lang);
  const locale = featureMessageLanguage(lang);
  const invitations = useListMotion<HTMLUListElement>();
  const [request, setRequest] = useState<CareerChangeRequest | null>(null);
  // Each choice saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} />;

  const locked = saving || !ready;
  const club = CLUBS[career.clubId]!;
  const standing = seasonStanding(career);
  const risk = riskOf(career.pressure);
  const money = (value: number, digits = 1) => formatMoney(value, digits, locale);
  const { budget } = career.finances;

  function askStaff(role: keyof Staff) {
    const from = career!.staff[role];
    setRequest({
      title: fillMessage(words.askStaff, { role: words[role].toLocaleLowerCase(locale) }),
      text: fillMessage(words.askStaffText, {
        from,
        to: from + 1,
        fee: money(staffUpgradeCost(from)),
        week: money(staffCost(from + 1) - staffCost(from), 2),
      }),
      action: words.yesStaff,
      keep: words.notNow,
      refused: words.refusedStaff,
      apply: (current) => (current.staff[role] === from ? upgradeStaff(current, role) : current),
    });
  }

  function askJob(offer: JobOffer) {
    setRequest({
      title: fillMessage(words.askJob, { club: CLUBS[offer.clubId]!.name }),
      text: fillMessage(words.askJobText, { budget: money(offer.budget), n: offer.objective }),
      action: words.yesJob,
      keep: words.notNow,
      refused: words.refusedJob,
      apply: (current) => takeJob(current, offer.id),
    });
  }

  function askResign() {
    setRequest({
      title: fillMessage(words.askResign, { club: club.name }),
      text: words.askResignText,
      action: words.yesResign,
      keep: words.stay,
      refused: words.refusedResign,
      apply: resign,
    });
  }

  const offers = career.jobOffers.filter((offer) => CLUBS[offer.clubId]);
  const invites = (
    <SectionCard title={words.offers}>
      {offers.length ? (
        <ul ref={invitations} className="file-rows">
          {offers.map((offer) => {
            const suitor = CLUBS[offer.clubId]!;
            return (
              <li key={offer.id} className="flex-wrap">
                <Crest club={suitor} size={40} />
                <span className="min-w-0 flex-1">
                  <strong>{suitor.name}</strong>
                  <small>
                    {fillMessage(words.offer, {
                      league: getLeague(offer.leagueId).name,
                      budget: money(offer.budget),
                      n: offer.objective,
                    })}
                  </small>
                </span>
                <Button type="button" disabled={locked} onClick={() => askJob(offer)}>
                  {words.sign}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title={words.noOffers} hint={words.noOffersHint} />
      )}
    </SectionCard>
  );

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>
            {career.sacked ? (
              words.noClub
            ) : (
              <>
                {fillMessage(words.goal, { club: club.name, n: career.objective })}{" "}
                {standing.position ? fillMessage(words.place, { n: standing.position }) : null}
              </>
            )}
          </p>
        </header>

        {career.sacked ? (
          invites
        ) : (
          <>
            <div className="file-ledger">
              <LedgerEntry
                label={words.trust}
                value={`${Math.round(career.approval)}%`}
                tone={toneFor(career.approval, { good: 55, warn: 35 })}
                hint={words.trustHint}
              />
              <LedgerEntry
                label={words.fans}
                value={`${Math.round(career.fanApproval)}%`}
                tone={toneFor(career.fanApproval, { good: 55, warn: 35 })}
                hint={words.fansHint}
              />
              <LedgerEntry
                label={words.pressure}
                value={`${Math.round(career.pressure)}%`}
                tone={risk}
                hint={words[`risk_${risk}`]}
              />
              <LedgerEntry
                to="/finances"
                label={words.staffCost}
                value={money(staffBill(career), 2)}
                hint={words.staffCostHint}
              />
            </div>

            <div className="file-stack">
              <div className="file-stack file-pair items-start">
                <SectionCard title={words.staff}>
                  <ul className="file-rows">
                    {ROLES.map((role) => {
                      const level = career.staff[role];
                      const price = staffUpgradeCost(level);
                      return (
                        <li key={role} className="flex-wrap">
                          <span className="min-w-0 flex-1">
                            <strong>{words[role]}</strong>
                            <small>
                              {fillMessage(words.level, { n: level })}
                              {role === "olheiro" ? `. ${words.olheiroHint}` : null}
                            </small>
                          </span>
                          {level >= TOP_LEVEL ? (
                            <span className="file-note">{words.top}</span>
                          ) : budget < price ? (
                            <span className="file-note">
                              {fillMessage(words.short, { gap: money(price - budget) })}
                            </span>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              disabled={locked}
                              onClick={() => askStaff(role)}
                            >
                              {fillMessage(words.improve, { fee: money(price) })}
                              <span className="sr-only">: {words[role]}</span>
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </SectionCard>
                {invites}
              </div>

              <SectionCard title={words.post}>
                <p className="file-note">{words.postHint}</p>
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  <Link to="/perfil" className="file-card-link">
                    {words.profile}
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    className="text-destructive"
                    disabled={locked}
                    onClick={askResign}
                  >
                    {words.resign}
                  </Button>
                </div>
              </SectionCard>
            </div>
          </>
        )}
      </div>
      {request ? (
        <ConfirmChange
          request={request}
          career={career}
          update={update}
          onClose={() => setRequest(null)}
        />
      ) : null}
    </GameShell>
  );
}
