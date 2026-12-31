import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { isSubscriptionActive, useSubscription } from "@/hooks/useSubscription";
import { useT } from "@/i18n/context";
import { subscriptionMessages } from "@/i18n/subscription-messages";
import { withPaymentTimeout } from "@/lib/embedded-checkout";
import { reportSilent } from "@/lib/silent-errors";
import { createPortalSession } from "@/utils/payments.functions";

/**
 * The way to cancel the pass, for whoever has one. Stripe keeps the page; the
 * game only opens it. Inside a match it opens apart: leaving would end the match.
 */
export function ManageSubscription({ apart = false }: { apart?: boolean }) {
  const { lang } = useT();
  const words = subscriptionMessages(lang);
  const subscribed = isSubscriptionActive(useSubscription().data);
  const openPortal = useServerFn(createPortalSession);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  if (!subscribed) return null;

  async function open() {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailed(false);
    try {
      const returnUrl = `${window.location.origin}/compras`;
      const answer = await withPaymentTimeout(openPortal({ data: { returnUrl } }));
      if ("error" in answer) throw new Error(answer.error);
      if (apart) setAddress(answer.url);
      else window.location.assign(answer.url);
    } catch (error) {
      setFailed(true);
      reportSilent("checkout.operation", error, {
        classification: "degradation",
        feature: "checkout",
        phase: "portal",
        dedupeKey: "subscription-portal",
      });
    } finally {
      // Coming back with the browser's button finds the page as it was left.
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="grid justify-items-start gap-2">
      <p className="text-sm text-muted-foreground">{words.hint}</p>
      {address ? (
        <a
          href={address}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonVariants({ variant: "outline" })}
        >
          {words.open}
        </a>
      ) : (
        <Button type="button" variant="outline" loading={busy} onClick={() => void open()}>
          {words.manage}
        </Button>
      )}
      {failed ? (
        <p role="alert" className="text-sm">
          {words.failed}{" "}
          <a
            href="/contato"
            target={apart ? "_blank" : undefined}
            rel={apart ? "noopener" : undefined}
            className="font-semibold text-primary underline underline-offset-4"
          >
            {words.contact}
          </a>
        </p>
      ) : null}
    </div>
  );
}
