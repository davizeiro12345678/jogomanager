import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { FormPips } from "@/components/game/FormPips";
import { SectionCard } from "@/components/game/screen-parts";
import { GuestSignInButton } from "@/components/store/GuestSignInNotice";
import { Button } from "@/components/ui/button";
import { opponentReport } from "@/game/coin-services";
import type { CareerState } from "@/game/types";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { useStoredServices } from "@/hooks/useStoredServices";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { serviceMessages } from "@/i18n/service-messages";
import { spendCoinsOnService } from "@/lib/coin-services.functions";
import { CAREER_SERVICES } from "@/lib/wallet-rules";

const { cost, weeklyLimit } = CAREER_SERVICES.opponent_report;

/** Tactical report on the next opponent, unlocked with coins for that match. */
export function OpponentReportCard({ career }: { career: CareerState }) {
  const { lang } = useT();
  const words = serviceMessages(lang);
  const report = opponentReport(career);
  const userId = useAuthUserId();
  const spend = useServerFn(spendCoinsOnService);
  const queryClient = useQueryClient();
  const stored = useStoredServices(userId).data?.opponentReports ?? 0;
  const key = report ? `jm.opp-report:${career.clubId}:${career.season}:${report.round}` : "";
  const [unlocked, setUnlocked] = useState(false);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      setUnlocked(Boolean(key) && localStorage.getItem(key) === "1");
    } catch {
      setUnlocked(false);
    }
  }, [key]);

  // It costs coins, and free play spends none.
  if (!report || career.sandbox) return null;

  async function unlock() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const result = await spend({
        data: { service: "opponent_report", requestId: crypto.randomUUID() },
      });
      if (!result.ok) {
        toast.error(
          result.reason === "not_enough_coins"
            ? fillMessage(words.needCoins, { n: cost })
            : result.reason === "weekly_limit"
              ? fillMessage(words.weekly, { n: weeklyLimit })
              : words.refused,
        );
        return;
      }
      try {
        localStorage.setItem(key, "1");
      } catch {
        // Still shown for this visit.
      }
      setUnlocked(true);
      await queryClient.invalidateQueries({ queryKey: ["wallet"] });
    } catch {
      toast.error(words.failed);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const number = (value: number) => value.toLocaleString(featureMessageLanguage(lang));
  return (
    <SectionCard title={words.report}>
      {unlocked ? (
        <dl className="file-facts">
          <div>
            <dt>{words.situation}</dt>
            <dd>
              {report.opponentName} ·{" "}
              {report.position ? fillMessage(words.place, { n: report.position }) : words.noPlace} ·{" "}
              {report.atHome ? words.visits : words.hosts}
            </dd>
          </div>
          <div>
            <dt>{words.last}</dt>
            <dd>
              {report.form.length ? (
                <FormPips form={report.form} label={words.last} />
              ) : (
                words.noGames
              )}
            </dd>
          </div>
          <div>
            <dt>{words.goals}</dt>
            <dd>
              {fillMessage(words.goalsText, {
                scored: number(report.goalsForAvg),
                against: number(report.goalsAgainstAvg),
              })}
              {report.secondHalfGoalShare === null
                ? ""
                : ` · ${fillMessage(words.secondHalf, { n: report.secondHalfGoalShare })}`}
            </dd>
          </div>
          <div>
            <dt>{words.how}</dt>
            <dd>{words[report.approach]}</dd>
          </div>
          <div>
            <dt>{words.advice}</dt>
            <dd className="font-semibold">{words[report.advice]}</dd>
          </div>
        </dl>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="file-note min-w-0 flex-1 basis-64">
            {fillMessage(words.reportHint, { name: report.opponentName })}
          </p>
          {userId === null ? (
            <GuestSignInButton />
          ) : (
            <Button
              type="button"
              variant="outline"
              loading={busy}
              disabled={!userId}
              onClick={() => void unlock()}
            >
              {stored > 0
                ? fillMessage(words.reportStored, { n: stored })
                : fillMessage(words.reportBuy, { cost })}
            </Button>
          )}
        </div>
      )}
    </SectionCard>
  );
}
