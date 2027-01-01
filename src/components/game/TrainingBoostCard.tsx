import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import type { CareerState } from "@/game/types";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import type { PaidCareer } from "@/hooks/usePaidCareerChanges";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { serviceMessages } from "@/i18n/service-messages";
import { activateTrainingBoost, boostActive, getBoostState } from "@/lib/boost.functions";

const BOOST_QUERY_KEY = ["training-boost"] as const;

/** Shows stored training boosts and applies one to the current career. */
export function TrainingBoostCard({ career, paid }: { career: CareerState; paid: PaidCareer }) {
  const { lang } = useT();
  const words = serviceMessages(lang);
  const guest = useAuthUserId() === null;
  const queryClient = useQueryClient();
  const fetchState = useServerFn(getBoostState);
  const activate = useServerFn(activateTrainingBoost);
  const [busy, setBusy] = useState(false);
  const boost = useQuery({ queryKey: BOOST_QUERY_KEY, queryFn: () => fetchState(), retry: 0 });
  const left = boost.data?.boostsLeft ?? 0;
  const until = boostActive(boost.data) ? (boost.data?.activeUntil ?? null) : null;

  async function start() {
    if (busy || paid.locked) return;
    setBusy(true);
    try {
      const result = await paid.charge(() => activate());
      if (!result.ok) {
        toast.error(result.reason === "no_boost" ? words.boostNone : words.refused);
        return;
      }
      const boostUntil = result.activeUntil;
      const applied = !boostUntil || (await paid.apply(career, (c) => ({ ...c, boostUntil })));
      await queryClient.invalidateQueries({ queryKey: BOOST_QUERY_KEY });
      await queryClient.invalidateQueries({ queryKey: ["wallet"] });
      // When it did not arrive, the card offers to apply the active boost.
      if (applied) toast.success(words.boostDone);
      else toast.error(words.boostAway);
    } catch {
      toast.error(guest ? words.boostSignIn : words.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard title={words.boost}>
      <p className="file-note">{words.boostHint}</p>
      <p role="status" className="mt-2">
        {guest
          ? words.boostGuest
          : boost.data
            ? fillMessage(words.boostLeft, { n: left })
            : boost.isError
              ? words.boostUnread
              : words.boostReading}
        {until
          ? ` · ${fillMessage(words.boostUntil, {
              day: new Date(until).toLocaleDateString(featureMessageLanguage(lang), {
                day: "2-digit",
                month: "short",
              }),
            })}`
          : ""}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {left > 0 ? (
          <Button
            type="button"
            loading={busy}
            disabled={paid.locked && !busy}
            onClick={() => void start()}
          >
            {until ? words.boostMore : words.boostStart}
          </Button>
        ) : // Trying again clears the error; the pressed button stays while the answer is on its way.
        !guest && boost.isFetched && !boost.data ? (
          <Button
            type="button"
            variant="outline"
            loading={boost.isFetching}
            onClick={() => void boost.refetch()}
          >
            {words.boostRetry}
          </Button>
        ) : (
          <Link to="/loja" className={buttonVariants({ variant: "outline" })}>
            {words.boostGet}
          </Link>
        )}
        {/* Keep the career in step with a boost activated on another device. */}
        {until && career.boostUntil !== until ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy || paid.locked}
            onClick={() => void paid.apply(career, (c) => ({ ...c, boostUntil: until }))}
          >
            {words.boostApply}
          </Button>
        ) : null}
      </div>
    </SectionCard>
  );
}
