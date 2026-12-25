import { GuestSignInButton } from "@/components/store/GuestSignInNotice";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { applyInjuryRecovery } from "@/game/coin-services";
import type { CareerState } from "@/game/types";
import type { PaidCareer } from "@/hooks/usePaidCareerChanges";
import { useStoredServices } from "@/hooks/useStoredServices";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { serviceMessages } from "@/i18n/service-messages";
import { CAREER_SERVICES, INJURY_RECOVERY_WEEKS } from "@/lib/wallet-rules";
import { ServiceRow } from "./ServiceRow";
import { useCoinService } from "./useCoinService";

const { cost, weeklyLimit } = CAREER_SERVICES.injury_recovery;

/** Medical department: spend coins to shorten one player's injury. */
export function InjuryRecoveryCard({ career, paid }: { career: CareerState; paid: PaidCareer }) {
  const words = serviceMessages(useT().lang);
  const { userId, buy, button } = useCoinService(career, paid, words);
  const stored = useStoredServices(userId).data?.injuryTreatments ?? 0;
  const injured = Object.values(career.players)
    .filter((p) => p.injuryWeeks > 0)
    .sort((a, b) => b.ovr - a.ovr);
  if (injured.length === 0) return null;
  const weeks = { n: INJURY_RECOVERY_WEEKS };

  return (
    <SectionCard title={words.medical}>
      <p className="file-note">
        {fillMessage(words.medicalHint, weeks)}{" "}
        {fillMessage(words.price, { cost, limit: weeklyLimit })}
        {stored > 0 ? ` ${fillMessage(words.stored, { n: stored })}` : ""}
      </p>
      {userId === null ? <GuestSignInButton className="mt-3" /> : null}
      <ul className="file-rows mt-3">
        {injured.slice(0, 6).map((p) => (
          <ServiceRow
            key={p.id}
            name={p.name}
            detail={fillMessage(p.injuryWeeks === 1 ? words.weekOut : words.weeksOut, {
              n: p.injuryWeeks,
              level: Math.round(p.ovr),
            })}
          >
            <Button
              type="button"
              variant="outline"
              {...button(p.id)}
              onClick={() =>
                void buy({
                  service: "injury_recovery",
                  key: p.id,
                  apply: (c) => applyInjuryRecovery(c, p.id),
                  done: fillMessage(words.treated, weeks),
                })
              }
            >
              {stored > 0 ? words.treatStored : fillMessage(words.treat, { cost })}
            </Button>
          </ServiceRow>
        ))}
      </ul>
    </SectionCard>
  );
}
