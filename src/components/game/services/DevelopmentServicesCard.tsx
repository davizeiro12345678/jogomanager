import { useMemo, useState } from "react";

import { SectionCard } from "@/components/game/screen-parts";
import { GuestSignInButton } from "@/components/store/GuestSignInNotice";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import {
  applyPremiumScout,
  applyTrainingUpgrade,
  canUpgradeTraining,
  premiumScoutCandidates,
} from "@/game/coin-services-training";
import type { CareerState } from "@/game/types";
import type { PaidCareer } from "@/hooks/usePaidCareerChanges";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { serviceMessages } from "@/i18n/service-messages";
import { CAREER_SERVICES } from "@/lib/wallet-rules";
import { useCoinService } from "./useCoinService";

export function DevelopmentServicesCard({
  career,
  paid,
  mode,
}: {
  career: CareerState;
  paid: PaidCareer;
  mode: "training" | "scouting";
}) {
  const words = serviceMessages(useT().lang);
  const codes = usePositionCodes();
  const { userId, buy, button } = useCoinService(career, paid, words);
  const [target, setTarget] = useState("");
  const training = mode === "training";
  const service = training ? "training_upgrade" : "premium_scout";
  const { cost, weeklyLimit } = CAREER_SERVICES[service];
  const candidates = useMemo(
    () => (training ? [] : premiumScoutCandidates(career).slice(0, 40)),
    [training, career],
  );
  const player = candidates.find((p) => p.id === target) ?? candidates[0];
  const valid = training ? canUpgradeTraining(career) : Boolean(player);

  return (
    <SectionCard title={training ? words.upgrade : words.scout}>
      <p className="file-note">
        {training ? words.upgradeHint : words.scoutHint}{" "}
        {fillMessage(words.price, { cost, limit: weeklyLimit })}
      </p>
      {training ? null : (
        <Field label={words.target} className="mt-3 max-w-md">
          <NativeSelect
            value={player?.id ?? ""}
            onChange={(event) => setTarget(event.target.value)}
            disabled={!player}
          >
            {player ? null : <option value="">{words.targetNone}</option>}
            {candidates.map((p) => (
              <option key={p.id} value={p.id}>
                {fillMessage(words.targetRow, { name: p.name, pos: codes[p.pos], age: p.age })}
              </option>
            ))}
          </NativeSelect>
        </Field>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {userId === null ? <GuestSignInButton /> : null}
        <Button
          type="button"
          variant="outline"
          {...button(mode)}
          // Bought out, it stays in reach of the keyboard and says why.
          aria-disabled={!valid || undefined}
          onClick={() =>
            valid &&
            void buy({
              service,
              key: mode,
              apply: (c) =>
                training ? applyTrainingUpgrade(c) : applyPremiumScout(c, player?.id ?? ""),
              done: training ? words.upgradeDone : words.scoutDone,
            })
          }
        >
          {valid
            ? fillMessage(words.buy, { cost })
            : training
              ? words.upgradeOff
              : words.targetNone}
        </Button>
      </div>
    </SectionCard>
  );
}
