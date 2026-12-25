import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { DevelopmentServicesCard } from "@/components/game/services/DevelopmentServicesCard";
import { Button } from "@/components/ui/button";
import { toneClass, toneFor } from "@/components/ui/hud-tone";
import { runPremiumScouting, runScouting } from "@/game/career";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import { useCareer } from "@/hooks/useCareer";
import { usePaidCareerChanges } from "@/hooks/usePaidCareerChanges";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { scoutingMessages } from "@/i18n/scouting-messages";
import { spendScoutReportFn } from "@/lib/wallet-items.functions";
import { PREMIUM_SCOUT_REPORT_SIZE } from "@/lib/wallet-rules";
import "@/components/game/career-file.css";

/** Send the scouts, read the names; what costs coins comes after. */
export function ScoutingPage() {
  const { career: ready, settling, update, saving, status, isLoading } = useCareer();
  const paid = usePaidCareerChanges({ career: ready, saving, status, update });
  const { locked } = paid;
  const { lang } = useT();
  const words = scoutingMessages(lang);
  const locale = featureMessageLanguage(lang);
  const spendReport = useServerFn(spendScoutReportFn);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  // Each report saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  if (!career) return <NoCareer loading={isLoading} />;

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
      toast.error(words.guest);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const reports = career.scoutReports;
  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>{fillMessage(words.level, { n: career.staff.olheiro })}</p>
          <Button
            type="button"
            className="mt-4"
            disabled={locked}
            onClick={() => {
              const next = runScouting(career);
              if (update(next))
                toast.success(fillMessage(words.sent, { n: next.scoutReports.length }));
            }}
          >
            {words.send}
          </Button>
        </header>

        <div className="file-stack">
          <SectionCard
            title={words.names}
            state={
              reports.length
                ? undefined
                : { kind: "empty", title: words.none, hint: words.noneHint }
            }
          >
            <ul className="file-rows file-pair grid gap-x-6">
              {reports.map((r) => {
                const club = CLUBS[r.clubId];
                return (
                  <li key={r.id}>
                    {club ? <Crest club={club} size={32} detail="simple" /> : null}
                    <span className="min-w-0 flex-1">
                      <strong>{r.name}</strong>
                      <small>
                        {fillMessage(words.person, {
                          pos: r.pos,
                          age: r.age,
                          club: club?.name ?? r.clubId,
                        })}
                      </small>
                      <small>
                        {fillMessage(words.value, { fee: formatMoney(r.value, 1, locale) })}
                      </small>
                    </span>
                    <span
                      className={`file-score ${toneClass[toneFor(r.potential, { good: 82, warn: 70 })]}`}
                    >
                      <strong>{fillMessage(words.future, { n: r.potential })}</strong>
                      <small>{fillMessage(words.now, { n: r.ovr })}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          </SectionCard>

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
        </div>
      </div>
    </GameShell>
  );
}
