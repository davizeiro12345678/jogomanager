import { GuestSignInButton } from "@/components/store/GuestSignInNotice";
import { loanNote } from "@/components/game/loan-note";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import {
  applyContractRenewal,
  applyStadiumUpgrade,
  applyYouthBoost,
  canUpgradeStadium,
  contractRenewalCandidates,
  youthBoostCandidates,
} from "@/game/coin-services";
import { growthCeiling } from "@/game/player-development";
import type { CareerState } from "@/game/types";
import type { PaidCareer } from "@/hooks/usePaidCareerChanges";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { serviceMessages } from "@/i18n/service-messages";
import {
  CAREER_SERVICES,
  CONTRACT_MAX_YEARS,
  CONTRACT_RENEWAL_YEARS,
  STADIUM_UPGRADE_RATE,
  YOUTH_BOOST_MAX_AGE,
  YOUTH_BOOST_POTENTIAL,
  type CareerService,
} from "@/lib/wallet-rules";
import { ServiceRow } from "./ServiceRow";
import { StadiumUpgradePreview } from "./StadiumUpgradePreview";
import { useCoinService } from "./useCoinService";

/** Coin investments: youth development, stadium and contracts, charged by the server first. */
export function CareerUpgradesCard({ career, paid }: { career: CareerState; paid: PaidCareer }) {
  const { lang } = useT();
  const words = serviceMessages(lang);
  const { userId, buy, button } = useCoinService(career, paid, words);
  const young = youthBoostCandidates(career).slice(0, 5);
  const expiring = contractRenewalCandidates(career).slice(0, 5);
  const borrowed = Object.values(career.players).filter(
    (p) => p.clubId === career.clubId && p.loan,
  );
  const price = (service: CareerService) => {
    const { cost, weeklyLimit } = CAREER_SERVICES[service];
    return fillMessage(words.price, { cost, limit: weeklyLimit });
  };
  const cost = (service: CareerService) => ({ cost: CAREER_SERVICES[service].cost });
  const canExpand = canUpgradeStadium(career);

  return (
    <SectionCard title={words.invest}>
      {userId === null ? <GuestSignInButton /> : null}

      <h3 className="mt-4">{words.youth}</h3>
      <p className="file-note">
        {fillMessage(words.youthHint, { n: YOUTH_BOOST_POTENTIAL, age: YOUTH_BOOST_MAX_AGE })}{" "}
        {young.length ? price("youth_boost") : words.youthNone}
      </p>
      <ul className="file-rows mt-2">
        {young.map((p) => {
          const from = Math.round(growthCeiling(p));
          return (
            <ServiceRow
              key={p.id}
              name={p.name}
              detail={fillMessage(words.youthRow, {
                age: p.age,
                from,
                to: Math.min(99, from + YOUTH_BOOST_POTENTIAL),
              })}
            >
              <Button
                variant="outline"
                type="button"
                {...button(p.id)}
                onClick={() =>
                  void buy({
                    service: "youth_boost",
                    key: p.id,
                    apply: (c) => applyYouthBoost(c, p.id),
                    done: fillMessage(words.youthDone, { name: p.name, n: YOUTH_BOOST_POTENTIAL }),
                  })
                }
              >
                {fillMessage(words.youthBuy, cost("youth_boost"))}
              </Button>
            </ServiceRow>
          );
        })}
      </ul>

      <h3 className="mt-6">{words.stadium}</h3>
      <p className="file-note">
        {fillMessage(words.stadiumHint, { n: Math.round(STADIUM_UPGRADE_RATE * 100) })}{" "}
        {price("stadium_upgrade")}
      </p>
      <StadiumUpgradePreview career={career} />
      <Button
        variant="outline"
        type="button"
        {...button("stadium")}
        // Bought out, it stays in reach of the keyboard and says why.
        aria-disabled={!canExpand || undefined}
        onClick={() =>
          canExpand &&
          void buy({
            service: "stadium_upgrade",
            key: "stadium",
            apply: applyStadiumUpgrade,
            done: words.stadiumDone,
          })
        }
      >
        {canExpand ? fillMessage(words.stadiumBuy, cost("stadium_upgrade")) : words.stadiumMax}
      </Button>

      <h3 className="mt-6">{words.renewal}</h3>
      <p className="file-note">
        {fillMessage(words.renewalHint, { n: CONTRACT_RENEWAL_YEARS, max: CONTRACT_MAX_YEARS })}{" "}
        {expiring.length ? price("contract_renewal") : words.renewalNone}
      </p>
      <ul className="file-rows mt-2">
        {expiring.map((p) => {
          const from = p.contractYears ?? 2;
          return (
            <ServiceRow
              key={p.id}
              name={p.name}
              detail={fillMessage(words.renewalRow, {
                from,
                to: Math.min(CONTRACT_MAX_YEARS, from + CONTRACT_RENEWAL_YEARS),
              })}
            >
              <Button
                variant="outline"
                type="button"
                {...button(`c-${p.id}`)}
                onClick={() =>
                  void buy({
                    service: "contract_renewal",
                    key: `c-${p.id}`,
                    apply: (c) => applyContractRenewal(c, p.id),
                    done: fillMessage(words.renewalDone, { name: p.name }),
                  })
                }
              >
                {fillMessage(words.renewalBuy, cost("contract_renewal"))}
              </Button>
            </ServiceRow>
          );
        })}
        {borrowed.map((p) => (
          <ServiceRow key={p.id} name={p.name} detail={loanNote(p, lang) ?? ""} />
        ))}
      </ul>
    </SectionCard>
  );
}
