import { Progress } from "@/components/ui/progress";
import { applyStadiumUpgrade, canUpgradeStadium } from "@/game/coin-services";
import type { CareerState } from "@/game/types";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { serviceMessages } from "@/i18n/service-messages";
import { STADIUM_UPGRADE_MAX_LEVEL } from "@/lib/wallet-rules";

export function StadiumUpgradePreview({ career }: { career: CareerState }) {
  const { lang } = useT();
  const words = serviceMessages(lang);
  const locale = featureMessageLanguage(lang);
  const level = career.stadiumUpgrades ?? 0;
  const canUpgrade = canUpgradeStadium(career);
  const seats = (n: number) => fillMessage(words.seats, { n: n.toLocaleString(locale) });
  const capacities = [
    [words.now, career.capacity],
    ...(canUpgrade ? ([[words.next, applyStadiumUpgrade(career).capacity]] as const) : []),
  ] as const;
  return (
    <div className="my-3 border-y border-border py-3">
      <p className="mb-2 flex flex-wrap justify-between gap-2">
        <strong>{fillMessage(words.level, { n: level, max: STADIUM_UPGRADE_MAX_LEVEL })}</strong>
        <span className="text-muted-foreground">{canUpgrade ? words.open : words.full}</span>
      </p>
      <Progress value={level} max={STADIUM_UPGRADE_MAX_LEVEL} aria-label={words.bar} />
      <dl className="file-facts mt-3 grid-cols-2">
        {capacities.map(([label, capacity]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="hud-num font-bold">{seats(capacity)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
