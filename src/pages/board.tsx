import { Link } from "@tanstack/react-router";

import { AskFirst } from "@/components/game/AskFirst";
import { useCareerChange } from "@/components/game/career-change";
import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { shortMoney } from "@/components/game/market/money-week";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { toneFor } from "@/components/ui/hud-tone";
import { useListMotion } from "@/components/ui/use-list-motion";
import { resign, takeJob, upgradeStaff } from "@/game/career";
import { seasonStanding } from "@/game/career-desk";
import { staffUpgradeCost } from "@/game/career-staff";
import { CLUBS, getLeague } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import { staffBill, staffCost } from "@/game/events";
import type { Staff } from "@/game/types";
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
  const change = useCareerChange(update);
  // Each choice saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} />;

  const locked = saving || !ready;
  const club = CLUBS[career.clubId]!;
  const standing = seasonStanding(career);
  const risk = riskOf(career.pressure);
  const money = (value: number, digits = 1) => formatMoney(value, digits, locale);
  const { budget } = career.finances;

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
                <AskFirst
                  label={words.sign}
                  subject={suitor.name}
                  // The only way back to work is the one thing to do on this page.
                  variant={career.sacked && offers.length === 1 ? "default" : "outline"}
                  yesVariant="default"
                  disabled={locked}
                  question={fillMessage(words.askJob, { club: suitor.name })}
                  detail={fillMessage(words.askJobText, {
                    budget: money(offer.budget),
                    n: offer.objective,
                  })}
                  yes={words.yesJob}
                  no={words.notNow}
                  onYes={() =>
                    change(career, {
                      apply: (now) => takeJob(now, offer.id),
                      refused: words.refusedJob,
                      focus: "board-head",
                    })
                  }
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm">
          <strong>{words.noOffers}</strong>{" "}
          <span className="text-muted-foreground">{words.noOffersHint}</span>
        </p>
      )}
    </SectionCard>
  );

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header id="board-head" className="file-head">
          <h1>{words.title}</h1>
          <p>
            {career.sacked ? (
              words.noClub
            ) : (
              <>
                {fillMessage(words.goal, { club: club.name, n: career.objective })}{" "}
                {standing.started && standing.position
                  ? fillMessage(words.place, { n: standing.position })
                  : null}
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
                <SectionCard id="board-staff" title={words.staff}>
                  <ul className="file-rows">
                    {ROLES.map((role) => {
                      const level = career.staff[role];
                      const price = staffUpgradeCost(level);
                      const week = shortMoney(staffCost(level + 1) - staffCost(level), locale);
                      // Once the next step is out of reach, this row has no button to go back to.
                      const again =
                        level + 1 < TOP_LEVEL && budget - price >= staffUpgradeCost(level + 1);
                      return (
                        <li key={role} className="flex-wrap">
                          <span className="min-w-0 flex-1">
                            <strong>{words[role]}</strong>
                            <small>
                              {level < TOP_LEVEL
                                ? fillMessage(words.level, { n: level, week })
                                : null}{" "}
                              {role === "olheiro" ? words.olheiroHint : null}
                            </small>
                          </span>
                          {level >= TOP_LEVEL ? (
                            <span className="file-note">{words.top}</span>
                          ) : budget < price ? (
                            <span className="file-note">
                              {fillMessage(words.short, { gap: money(price - budget) })}
                            </span>
                          ) : (
                            <AskFirst
                              label={fillMessage(words.improve, { fee: money(price) })}
                              subject={words[role]}
                              variant="outline"
                              yesVariant="default"
                              disabled={locked}
                              question={fillMessage(words.askStaff, {
                                role: words[role].toLocaleLowerCase(locale),
                              })}
                              detail={fillMessage(words.askStaffText, {
                                from: level,
                                to: level + 1,
                                fee: money(price),
                                week,
                              })}
                              yes={words.yesStaff}
                              no={words.notNow}
                              onYes={() =>
                                change(career, {
                                  apply: (now) => upgradeStaff(now, role),
                                  refused: words.refusedStaff,
                                  focus: again ? undefined : "board-staff",
                                })
                              }
                            />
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
                  <AskFirst
                    label={words.resign}
                    variant="outline"
                    disabled={locked}
                    question={fillMessage(words.askResign, { club: club.name })}
                    detail={words.askResignText}
                    yes={words.yesResign}
                    no={words.stay}
                    onYes={() =>
                      change(career, {
                        apply: resign,
                        refused: words.refusedResign,
                        focus: "board-head",
                      })
                    }
                  />
                </div>
              </SectionCard>
            </div>
          </>
        )}
      </div>
    </GameShell>
  );
}
