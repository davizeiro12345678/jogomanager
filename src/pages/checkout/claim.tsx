import { getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useRef, useState } from "react";

import { CheckoutNotice } from "@/components/store/CheckoutNotice";
import { Button } from "@/components/ui/button";
import { paymentAnswer, paymentMessages } from "@/i18n/payment-messages";
import { useT } from "@/i18n/provider";
import { getConfiguredSupabaseClient } from "@/integrations/supabase/client";
import { claimGuestCheckout } from "@/lib/guest-checkout.functions";

const Route = getRouteApi("/checkout/claim");

const MAX_PENDING_POLLS = 5;
const PENDING_POLL_INTERVAL_MS = 3_000;

export function ClaimGuestCheckout() {
  const words = paymentMessages(useT().lang);
  const { intent, session_id: sessionId } = Route.useSearch();
  const claim = useServerFn(claimGuestCheckout);
  const [status, setStatus] = useState<"loading" | "delivered" | "pending" | "error">("loading");
  const [message, setMessage] = useState("");
  const [rechecking, setRechecking] = useState(false);
  const mountedRef = useRef(true);
  const pollCountRef = useRef(0);
  const pollTimerRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const deliver = useCallback(
    async (manual = false) => {
      if (!intent || !sessionId) {
        setStatus("error");
        setMessage("incomplete");
        return;
      }
      if (inFlightRef.current) return;
      clearPollTimer();
      inFlightRef.current = true;
      if (manual) {
        pollCountRef.current = 0;
        setRechecking(true);
      }

      try {
        const client = getConfiguredSupabaseClient();
        if (!client) {
          if (mountedRef.current) {
            setStatus("error");
            setMessage("reopen");
          }
          return;
        }
        const { data } = await client.auth.getSession();
        if (!mountedRef.current) return;
        if (!data.session) {
          setStatus("error");
          setMessage("reopen");
          return;
        }
        const result = await claim({ data: { intentId: intent, sessionId } });
        if (!mountedRef.current) return;
        if (result.status === "delivered") {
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
                currency: result.currency.toUpperCase(),
                purchase_mode: "guest_claim",
              });
            } catch {
              // Telemetry failure must not prevent confirming delivery.
            }
          }
          setStatus("delivered");
        } else if (result.status === "pending") {
          setStatus("pending");
          setMessage(result.message);
          if (pollCountRef.current < MAX_PENDING_POLLS) {
            pollCountRef.current += 1;
            pollTimerRef.current = window.setTimeout(() => {
              pollTimerRef.current = null;
              if (mountedRef.current) void deliver(false);
            }, PENDING_POLL_INTERVAL_MS);
          }
        } else {
          setStatus("error");
          setMessage(result.message);
        }
      } catch {
        if (mountedRef.current) {
          setStatus("error");
          setMessage("generic");
        }
      } finally {
        inFlightRef.current = false;
        if (mountedRef.current) setRechecking(false);
      }
    },
    [claim, clearPollTimer, intent, sessionId],
  );

  useEffect(() => {
    mountedRef.current = true;
    pollCountRef.current = 0;

    if (!intent || !sessionId) {
      setStatus("error");
      setMessage("incomplete");
      return () => {
        mountedRef.current = false;
        clearPollTimer();
      };
    }

    void deliver(false);
    const client = getConfiguredSupabaseClient();
    if (!client) {
      return () => {
        mountedRef.current = false;
        clearPollTimer();
      };
    }
    const { data: listener } = client.auth.onAuthStateChange((_event, session) => {
      if (session) void deliver(false);
    });
    return () => {
      mountedRef.current = false;
      clearPollTimer();
      listener.subscription.unsubscribe();
    };
  }, [clearPollTimer, deliver, intent, sessionId]);

  const own = { incomplete: words.incomplete, reopen: words.reopen, generic: words.generic };
  const answer = own[message as keyof typeof own] ?? paymentAnswer(message, words);
  const [title, text] = {
    loading: [words.confirming, words.confirmingHint],
    delivered: [words.delivered, words.deliveredHint],
    pending: [words.waiting, answer],
    error: [words.failed, answer],
  }[status] as [string, string];
  return (
    <CheckoutNotice
      title={title}
      text={text}
      problem={status === "error"}
      links={[
        ["/loja", words.store],
        ["/compras", words.purchases],
      ]}
    >
      {status === "pending" ? (
        <Button type="button" loading={rechecking} onClick={() => void deliver(true)}>
          {words.again}
        </Button>
      ) : null}
    </CheckoutNotice>
  );
}
