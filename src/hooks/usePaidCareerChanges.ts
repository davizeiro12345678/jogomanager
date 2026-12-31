import { useEffect, useMemo, useSyncExternalStore } from "react";
import { toast } from "sonner";

import type { CareerState } from "@/game/types";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import type { useCareer } from "@/hooks/useCareer";
import { useT } from "@/i18n/provider";
import { serviceMessages } from "@/i18n/service-messages";
import { canMutateCareer } from "@/lib/career-hydration";
import { isSandboxSlot, sandboxOwner } from "@/lib/career-slot";
import { PaidCareerChanges, type CareerChange } from "@/lib/paid-career-changes";

/** What a card needs to sell something that changes the career. */
export interface PaidCareer {
  /** Wrap the request that charges, so nothing else changes the career meanwhile. */
  charge: <T>(request: () => Promise<T>) => Promise<T>;
  /** False when the effect can no longer be used: say so (`lost`), or somebody pays twice. */
  apply: (source: CareerState, change: CareerChange) => Promise<boolean>;
  /** Another change is on its way: do not charge for something that must wait. */
  locked: boolean;
}

/** What a queue says when a paid effect has to wait, in the language on the screen. */
let paidNotice = "";

/** One queue per account, kept while the player moves between pages. */
const queues = new Map<string | null, PaidCareerChanges>();

function queueFor(owner: string | null): PaidCareerChanges {
  let queue = queues.get(owner);
  if (!queue) {
    queue = new PaidCareerChanges(() => toast.message(paidNotice));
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
  const account = useAuthUserId() ?? null;
  // What was paid for in the normal career never lands in a free-play one.
  const queue = queueFor(isSandboxSlot() ? sandboxOwner(account) : account);
  const notice = serviceMessages(useT().lang).paid;
  useEffect(() => {
    paidNotice = notice;
  }, [notice]);
  const busy = useSyncExternalStore(queue.subscribe, queue.isBusy, () => false);
  const refused = !career || saving || !canMutateCareer(status);
  useEffect(() => {
    queue.sync(refused ? null : career, update);
  }, [queue, career, refused, update]);
  useEffect(() => () => queue.leave(), [queue]);
  const locked = refused || busy;
  return useMemo(
    () => ({
      // The last barrier before the server takes coins: free play is always free.
      charge: (request) =>
        isSandboxSlot()
          ? Promise.reject(new Error("Free play never charges"))
          : queue.charge(request),
      apply: (source, change) => queue.apply(source, change),
      locked,
    }),
    [queue, locked],
  );
}
