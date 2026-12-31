import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { focusTitle } from "@/components/game/career-change";
import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { weakestStarter } from "@/components/game/market/market-compare";
import { askMarket } from "@/components/game/market/market-filters";
import { NoClub } from "@/components/game/NoClub";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { DevelopmentServicesCard } from "@/components/game/services/DevelopmentServicesCard";
import { Button } from "@/components/ui/button";
import { toneClass, toneFor } from "@/components/ui/hud-tone";
import { runPremiumScouting, runScouting } from "@/game/career";
import { scoutedPersonalities } from "@/game/career-staff";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import { operatingPlanFor } from "@/game/finance-forecast";
import type { CareerState } from "@/game/types";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { useCareer } from "@/hooks/useCareer";
import { usePaidCareerChanges } from "@/hooks/usePaidCareerChanges";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { gameWord } from "@/i18n/game-words";
import { marketMessages } from "@/i18n/market-messages";
import { useT } from "@/i18n/provider";
import { scoutingMessages } from "@/i18n/scouting-messages";
import { scoutingRoundMessages } from "@/i18n/scouting-round-messages";
import { spendScoutReportFn } from "@/lib/wallet-items.functions";
import { PREMIUM_SCOUT_REPORT_SIZE } from "@/lib/wallet-rules";
import "@/components/game/career-file.css";
import "@/components/game/market/money-pages.css";

/**
 * The names of a round never change, so a second trip in it brings nothing. The
 * id ends in season, round and order; those bought with coins start differently.
 */
function sentThisRound({ scoutReports, season, round }: CareerState): boolean {
  const trip = new RegExp(`^sc-.*-${season}-${round}-\\d+$`);
  return scoutReports.some((report) => trip.test(report.id));
}

/** Send the scouts once a round, then see who would improve the team. */
export function ScoutingPage() {
  const { career: ready, settling, update, saving, status, isLoading } = useCareer();
  const paid = usePaidCareerChanges({ career: ready, saving, status, update });
  const { locked } = paid;
  const { lang } = useT();
  const words = scoutingMessages(lang);
  const copy = scoutingRoundMessages(lang);
  const positions = marketMessages(lang);
  const locale = featureMessageLanguage(lang);
  const spendReport = useServerFn(spendScoutReportFn);
  const guest = useAuthUserId() === null;
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  // Each report saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  const sent = career ? sentThisRound(career) : false;
  const seen = career?.scoutReports;
  const characters = useMemo(() => scoutedPersonalities(seen ?? []), [seen]);
  const asked = useRef(false);
  useEffect(() => {
    // The pressed button left with the question; the names take its focus.
    if (sent && asked.current) focusTitle("scout-names");
    asked.current = false;
  }, [sent]);
  if (!career) return <NoCareer loading={isLoading} />;
  // What he would change here belongs to a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  async function openReport(source: NonNullable<typeof career>) {
    if (running.current || locked) return;
    running.current = true;
    setBusy(true);
    try {
      const result = await paid.charge(() => spendReport());
      if (!result.ok) {
        toast.error(result.reason === "no_report" ? words.noReport : words.failed);
        return;
      }
      const reportId = `${Date.now()}`;
      const applied = await paid.apply(source, (now) =>
        runPremiumScouting(now, reportId, PREMIUM_SCOUT_REPORT_SIZE),
      );
      if (!applied) toast.error(words.lost);
      else
        toast.success(
          fillMessage(result.freeWithPass ? words.usedPass : words.used, {
            n: PREMIUM_SCOUT_REPORT_SIZE,
            left: result.scoutReports,
          }),
        );
    } catch {
      toast.error(guest ? words.guest : words.unsure);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const reports = [...career.scoutReports].sort(
    (a, b) => b.potential - a.potential || b.ovr - a.ovr,
  );
  const level = career.staff.olheiro;
  const planned = operatingPlanFor(career).scouting;
  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>{sent ? copy.done : fillMessage(words.level, { n: level })}</p>
        </header>

        {sent ? null : (
          <section className="file-decision" aria-labelledby="scout-decision">
            <div>
              <h2 id="scout-decision">{copy.sendTitle}</h2>
              <p>
                {fillMessage(copy.sendText, { n: 3 + level + planned })}{" "}
                {fillMessage(copy.sendWhy, { l: level, p: planned })}{" "}
                {reports.some((r) => r.id.startsWith("sc-")) ? copy.replaces : null}
              </p>
            </div>
            <div className="file-decision-actions">
              <Button
                type="button"
                disabled={locked}
                onClick={() => {
                  const next = runScouting(career);
                  asked.current = true;
                  if (update(next))
                    toast.success(
                      fillMessage(words.sent, {
                        n: next.scoutReports.filter((r) => r.id.startsWith("sc-")).length,
                      }),
                    );
                }}
              >
                {words.send}
              </Button>
            </div>
          </section>
        )}

        <div className="file-stack">
          {reports.length ? (
            <SectionCard id="scout-names" title={words.names}>
              <p className="file-note mb-4">{copy.note}</p>
              <ul className="file-rows">
                {reports.map((r) => {
                  const club = CLUBS[r.clubId];
                  const rival = weakestStarter(career, r.pos);
                  const lead = rival ? r.ovr - rival.ovr : 0;
                  const character = characters.get(r.playerId);
                  const pos = positions[r.pos.toLowerCase() as "gk" | "df" | "mf" | "fw"];
                  return (
                    <li key={r.id} className="money-row" data-level="">
                      {club ? <Crest club={club} size={32} detail="simple" /> : <span />}
                      <div>
                        <strong>{r.name}</strong>
                        <small>
                          {fillMessage(words.person, {
                            pos,
                            age: r.age,
                            club: club?.name ?? r.clubId,
                          })}
                        </small>
                        {character ? (
                          <small>
                            {fillMessage(copy.character, { name: gameWord(character, locale) })}
                          </small>
                        ) : null}
                        {r.id.startsWith("sc-") ? null : <small>{words.premium}</small>}
                      </div>
                      <span
                        className={`file-score ${toneClass[toneFor(r.potential, { good: 82, warn: 70 })]}`}
                      >
                        <strong>{r.potential}</strong>
                        <small>{copy.potential}</small>
                      </span>
                      <div className="money-facts">
                        <span>
                          {fillMessage(r.potential > r.ovr ? copy.grows : copy.grown, {
                            n: r.ovr,
                            d: r.potential - r.ovr,
                          })}
                        </span>
                        <small>
                          {rival
                            ? fillMessage(
                                lead > 0 ? copy.above : lead < 0 ? copy.below : copy.even,
                                {
                                  n: Math.abs(lead),
                                  name: rival.name,
                                },
                              )
                            : copy.noRival}
                        </small>
                        <small>
                          {fillMessage(words.value, { fee: formatMoney(r.value, 1, locale) })}
                        </small>
                      </div>
                      <div className="money-actions">
                        <Link
                          to="/transfers"
                          className="file-card-link"
                          onClick={() => askMarket({ kind: "search", pos: r.pos, minOvr: r.ovr })}
                        >
                          {fillMessage(copy.find, { pos: pos.toLocaleLowerCase(locale), n: r.ovr })}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </SectionCard>
          ) : null}

          {career.sandbox ? null : (
            <details className="file-more">
              <summary>
                <span className="min-w-0 flex-1">
                  <strong>{copy.coins}</strong>
                  <small>{copy.coinsHint}</small>
                </span>
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <div className="file-stack file-pair items-start">
                <SectionCard title={words.premium}>
                  <p className="file-note">
                    {fillMessage(words.premiumHint, { n: PREMIUM_SCOUT_REPORT_SIZE })}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-4">
                    <Button
                      type="button"
                      variant="outline"
                      loading={busy}
                      disabled={locked && !busy}
                      onClick={() => void openReport(career)}
                    >
                      {words.premiumUse}
                    </Button>
                    <Link to="/loja" className="file-card-link">
                      {words.store}
                    </Link>
                  </div>
                </SectionCard>
                <DevelopmentServicesCard career={career} paid={paid} mode="scouting" />
              </div>
            </details>
          )}
        </div>
      </div>
    </GameShell>
  );
}
