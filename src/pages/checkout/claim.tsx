import { Link } from "@tanstack/react-router";

import { useServerFn } from "@tanstack/react-start";

import { CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";

import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";

import { claimGuestCheckout } from "@/lib/guest-checkout.functions";

import { getConfiguredSupabaseClient } from "@/integrations/supabase/client";
import { getRouteApi } from "@tanstack/react-router";
const Route = getRouteApi("/checkout/claim");

const MAX_PENDING_POLLS = 5;
const PENDING_POLL_INTERVAL_MS = 3_000;
const RETRY_CHECK_LABEL = "Verificar novamente";

export function ClaimGuestCheckout() {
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
        setMessage("O link da compra está incompleto.");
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
            setMessage("Abra o link de e-mail novamente para entrar e receber sua compra.");
          }
          return;
        }
        const { data } = await client.auth.getSession();
        if (!mountedRef.current) return;
        if (!data.session) {
          setStatus("error");
          setMessage("Abra o link de e-mail novamente para entrar e receber sua compra.");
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
          setMessage("Não foi possível vincular esta compra agora.");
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
      setMessage("O link da compra está incompleto.");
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

  return (
    <main className="pitch-bg grid min-h-dvh place-items-center px-4 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-border/60 bg-card/95 p-8 text-center shadow-2xl backdrop-blur-xl">
        {status === "loading" ? (
          <>
            <Loader2 className="mx-auto h-10 w-10 motion-safe:animate-spin text-primary" />
            <h1 className="mt-4 font-display text-2xl uppercase">Vinculando sua compra</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Estamos conferindo o pagamento e sua conta.
            </p>
          </>
        ) : null}
        {status === "delivered" ? (
          <>
            <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
            <h1 className="mt-4 font-display text-2xl uppercase">Item entregue</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Sua compra agora está vinculada a esta conta e aparece na carreira.
            </p>
          </>
        ) : null}
        {status === "pending" ? (
          <>
            <Loader2 className="mx-auto h-10 w-10 motion-safe:animate-spin text-primary" />
            <h1 className="mt-4 font-display text-2xl uppercase">Quase pronto</h1>
            <p className="mt-2 text-sm text-muted-foreground">{message}</p>
            <Button
              type="button"
              className="mt-5"
              variant="outline"
              disabled={rechecking}
              onClick={() => void deliver(true)}
            >
              <RefreshCw size={16} /> {RETRY_CHECK_LABEL}
            </Button>
          </>
        ) : null}
        {status === "error" ? (
          <>
            <XCircle className="mx-auto h-10 w-10 text-destructive" />
            <h1 className="mt-4 font-display text-2xl uppercase">Não foi possível entregar</h1>
            <p className="mt-2 text-sm text-muted-foreground">{message}</p>
          </>
        ) : null}
        <div className="mt-7 flex flex-col gap-2">
          <Button asChild>
            <Link to="/loja">Abrir minha loja</Link>
          </Button>
          <Button asChild variant="ghost">
            <Link to="/compras">Ver minhas compras</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
