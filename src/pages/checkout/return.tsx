import { getRouteApi, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { CheckoutNotice } from "@/components/store/CheckoutNotice";
import { Button } from "@/components/ui/button";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { paymentAnswer, paymentMessages } from "@/i18n/payment-messages";
import { useT } from "@/i18n/provider";
import { track } from "@/lib/analytics";
import { claimCheckoutSession } from "@/lib/checkout-claim.functions";
import { checkoutErrorMessage, withPaymentTimeout } from "@/lib/embedded-checkout";

const Route = getRouteApi("/checkout/return");

const MAX_TRIES = 15;

export function CheckoutReturn() {
  const { lang } = useT();
  const words = paymentMessages(lang);
  const { session_id: sessionId } = Route.useSearch();
  const userId = useAuthUserId();
  const { queryClient } = Route.useRouteContext();
  const claimSession = useServerFn(claimCheckoutSession);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "delivered" | "slow" | "error">("loading");
  const [message, setMessage] = useState("");
  const [coins, setCoins] = useState<number | null>(null);
  const [subscriptionDelivered, setSubscriptionDelivered] = useState(false);

  useEffect(() => {
    if (userId === undefined || userId === null) return;
    if (!sessionId) {
      setStatus("error");
      setMessage("incomplete");
      return;
    }
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    setStatus("loading");
    setMessage("");
    setCoins(null);
    setSubscriptionDelivered(false);

    async function check() {
      try {
        // Subscription fulfillment has no one-time purchase row; consult its attested state again while pending.
        const result = await withPaymentTimeout(claimSession({ data: { sessionId: sessionId! } }));
        if (!alive) return;
        if (result.status === "error") {
          setMessage(result.message);
          setStatus("error");
          return;
        }
        if (result.status === "delivered" && result.productKey) {
          // Count each confirmed delivery once, even if this page is reopened.
          const seenKey = `jm.purchase-tracked.${sessionId}`;
          let seen = false;
          try {
            seen = localStorage.getItem(seenKey) !== null;
            localStorage.setItem(seenKey, "1");
          } catch {
            // Storage blocked: still record this confirmation.
          }
          if (!seen) {
            try {
              window.__lovableEvents?.track?.("project.store_purchase_completed", {
                product_key: result.productKey,
                amount_cents: result.amountCents,
                currency: result.currency,
                purchase_mode: "account",
                kind: result.kind === "subscription" ? "subscription" : "one_time",
              });
            } catch {
              // Analytics cannot change the outcome of verified delivery.
            }
            track("compra_concluida", { produto: result.productKey });
          }
        }
        if (result.status === "delivered") {
          void queryClient.invalidateQueries({ queryKey: ["purchases", userId] });
          setCoins(result.coins ?? null);
          setSubscriptionDelivered(result.kind === "subscription");
          setStatus("delivered");
          return;
        }
        tries += 1;
        if (tries >= MAX_TRIES) {
          setStatus("slow");
          return;
        }
        // Wait for the preceding request; never overlap confirmation polls.
        timer = setTimeout(() => void check(), 2000);
      } catch (cause) {
        if (!alive) return;
        setMessage(checkoutErrorMessage(cause));
        setStatus("error");
      }
    }
    void check();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [attempt, userId, sessionId, claimSession, queryClient]);

  const next = sessionId
    ? `/checkout/return?session_id=${encodeURIComponent(sessionId)}`
    : "/compras";
  const links = [
    ["/loja", words.store],
    ["/compras", words.purchases],
  ] as const;
  if (userId === null)
    return (
      <CheckoutNotice title={words.signIn} text={words.signInHint} links={links}>
        <Button asChild>
          <Link to="/auth" search={{ next }}>
            {words.signInGo}
          </Link>
        </Button>
      </CheckoutNotice>
    );

  const state = userId === undefined ? "loading" : status;
  const [title, text] = {
    loading: [words.confirming, words.confirmingHint],
    delivered: [
      words.delivered,
      subscriptionDelivered
        ? words.pass
        : coins === null
          ? words.deliveredHint
          : fillMessage(words.balance, {
              n: coins.toLocaleString(featureMessageLanguage(lang)),
            }),
    ],
    slow: [words.waiting, words.waitingHint],
    error: [
      words.notConfirmed,
      message === "incomplete" ? words.incomplete : paymentAnswer(message, words),
    ],
  }[state] as [string, string];
  return (
    <CheckoutNotice title={title} text={text} problem={state === "error"} links={links}>
      {state === "slow" || state === "error" ? (
        <Button type="button" onClick={() => setAttempt((value) => value + 1)}>
          {words.again}
        </Button>
      ) : null}
    </CheckoutNotice>
  );
}
