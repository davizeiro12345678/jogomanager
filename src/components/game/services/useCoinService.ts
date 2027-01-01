import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { toast } from "sonner";

import type { CareerState } from "@/game/types";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import type { PaidCareer } from "@/hooks/usePaidCareerChanges";
import { fillMessage } from "@/i18n/feature-messages";
import type { ServiceMessages } from "@/i18n/service-messages";
import { spendCoinsOnService } from "@/lib/coin-services.functions";
import type { CareerChange } from "@/lib/paid-career-changes";
import { CAREER_SERVICES, type CareerService } from "@/lib/wallet-rules";

/**
 * One way to sell a career service: the server charges first, the effect enters
 * this career next, and only then the page says it is done. `busy` names the
 * button that is working; every other one waits for it.
 */
export function useCoinService(career: CareerState, paid: PaidCareer, words: ServiceMessages) {
  const userId = useAuthUserId();
  const spend = useServerFn(spendCoinsOnService);
  const queryClient = useQueryClient();
  const running = useRef(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function buy({
    service,
    key,
    apply,
    done,
  }: {
    service: CareerService;
    key: string;
    apply: CareerChange;
    done: string;
  }) {
    if (career.sandbox || !userId || running.current || paid.locked) return;
    running.current = true;
    setBusy(key);
    try {
      const result = await paid.charge(() =>
        spend({ data: { service, requestId: crypto.randomUUID() } }),
      );
      if (!result.ok) {
        const { cost, weeklyLimit } = CAREER_SERVICES[service];
        toast.error(
          result.reason === "not_enough_coins"
            ? fillMessage(words.needCoins, { n: cost })
            : result.reason === "weekly_limit"
              ? fillMessage(words.weekly, { n: weeklyLimit })
              : words.refused,
        );
        return;
      }
      const applied = await paid.apply(career, apply);
      await queryClient.invalidateQueries({ queryKey: ["wallet"] });
      if (applied) {
        const paidWith =
          result.paidWith === "stored_item"
            ? words.usedStored
            : fillMessage(words.balance, { n: result.coins });
        toast.success(`${done} ${paidWith}`);
      } else toast.error(words.lost);
    } catch {
      toast.error(words.failed);
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  return {
    userId,
    buy,
    /** The state of one buy button. */
    button: (key: string) => ({
      loading: busy === key,
      disabled: !userId || (busy !== key && (busy !== null || paid.locked)),
    }),
  };
}
