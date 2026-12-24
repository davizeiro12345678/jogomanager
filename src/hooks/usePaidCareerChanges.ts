import { useEffect, useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";

import type { CareerState } from "@/game/types";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import type { useCareer } from "@/hooks/useCareer";
import { canMutateCareer } from "@/lib/career-hydration";
import { PaidCareerChanges, type CareerChange } from "@/lib/paid-career-changes";

/** What a card needs to sell something that changes the career. */
export interface PaidCareer {
  /** Wrap the request that charges, so nothing else changes the career meanwhile. */
  charge: <T>(request: () => Promise<T>) => Promise<T>;
  /** False when the effect can no longer be used. See `PAID_CHANGE_LOST`. */
  apply: (source: CareerState, change: CareerChange) => Promise<boolean>;
  /** Another change is on its way: do not charge for something that must wait. */
  locked: boolean;
}

/** Shown when a paid effect could not be used, so nobody pays twice. */
export const PAID_CHANGE_LOST =
  "A carreira mudou durante o pedido. Confira seu histórico de moedas antes de tentar novamente.";

/** One queue per account, kept while the player moves between pages. */
const queues = new Map<string | null, PaidCareerChanges>();

function queueFor(owner: string | null): PaidCareerChanges {
  let queue = queues.get(owner);
  if (!queue) {
    queue = new PaidCareerChanges(() =>
      toast.message(
        "Pagamento feito. O efeito entra assim que a carreira puder ser salva. Se você saiu da página da compra, volte a ela para concluir.",
      ),
    );
    queues.set(owner, queue);
  }
  return queue;
}

/**
 * Applies what the player paid for as soon as the career accepts it. `locked`
 * tells a page to hold every control whose change would be refused or would
 * spoil a payment in progress.
 */
export function usePaidCareerChanges({
  career,
  saving,
  status,
  update,
}: Pick<ReturnType<typeof useCareer>, "career" | "saving" | "status" | "update">): PaidCareer {
  const queue = queueFor(useAuthUserId() ?? null);
  const busy = useSyncExternalStore(queue.subscribe, queue.isBusy, () => false);
  const refused = !career || saving || !canMutateCareer(status);
  useEffect(() => {
    queue.sync(refused ? null : career, update);
  }, [queue, career, refused, update]);
  useEffect(() => () => queue.leave(), [queue]);
  const locked = refused || busy;
  return useMemo(
    () => ({
      charge: (request) => queue.charge(request),
      apply: (source, change) => queue.apply(source, change),
      locked,
    }),
    [queue, locked],
  );
}
