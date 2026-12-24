import { getRouteApi } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { type FormEvent, useCallback, useEffect, useState } from "react";

import { CheckoutNotice } from "@/components/store/CheckoutNotice";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { fillMessage } from "@/i18n/feature-messages";
import { paymentAnswer, paymentMessages } from "@/i18n/payment-messages";
import { useT } from "@/i18n/provider";
import { supabase } from "@/integrations/supabase/client";
import { getGuestCheckoutStatus } from "@/lib/guest-checkout.functions";

const Route = getRouteApi("/checkout/guest");

const MAGIC_LINK_RESEND_COOLDOWN_SECONDS = 60;

function guestCheckoutStorageKey(intent: string, suffix: "email" | "magic-link-cooldown") {
  return "pfm3d.guest-checkout." + intent + "." + suffix;
}

function futureTimestamp(value: string | null): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > Date.now() ? parsed : null;
}

function readSessionStorage(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionStorage(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Storage unavailable or blocked in private browsing.
  }
}

function removeSessionStorage(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Storage unavailable or blocked in private browsing.
  }
}

export function GuestCheckoutReturn() {
  const words = paymentMessages(useT().lang);
  const { intent, session_id: sessionId } = Route.useSearch();
  const getStatus = useServerFn(getGuestCheckoutStatus);
  const [status, setStatus] = useState<"loading" | "pending" | "paid" | "error">(
    intent && sessionId ? "loading" : "error",
  );
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [resendCooldownEndsAt, setResendCooldownEndsAt] = useState<number | null>(null);
  const [resendCooldownSeconds, setResendCooldownSeconds] = useState(0);
  const cooldownNow = Date.now();
  const resendCooldownActive = resendCooldownEndsAt !== null && resendCooldownEndsAt > cooldownNow;
  const displayedCooldownSeconds = resendCooldownActive
    ? Math.max(resendCooldownSeconds, Math.ceil((resendCooldownEndsAt - cooldownNow) / 1_000))
    : 0;

  const refresh = useCallback(async () => {
    if (!intent || !sessionId) {
      setStatus("error");
      setMessage("");
      return;
    }
    setStatus("loading");
    try {
      const result = await getStatus({ data: { intentId: intent, sessionId } });
      if (result.status === "paid") {
        setStatus("paid");
        return;
      }
      if (result.status === "pending") {
        setStatus("pending");
        return;
      }
      setStatus("error");
      setMessage("message" in result ? result.message : "");
    } catch {
      setStatus("error");
      setMessage("generic");
    }
  }, [getStatus, intent, sessionId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    setSent(false);
    setResendCooldownEndsAt(null);
    setMessage("");

    if (!intent) {
      setEmail("");
      return;
    }

    const remembered = readSessionStorage(guestCheckoutStorageKey(intent, "email"));
    setEmail(remembered ?? "");

    const cooldownKey = guestCheckoutStorageKey(intent, "magic-link-cooldown");
    const restoredCooldown = sessionId ? futureTimestamp(readSessionStorage(cooldownKey)) : null;
    if (restoredCooldown) {
      setSent(true);
      setResendCooldownEndsAt(restoredCooldown);
    } else {
      removeSessionStorage(cooldownKey);
    }
  }, [intent, sessionId]);

  useEffect(() => {
    if (!resendCooldownEndsAt) {
      setResendCooldownSeconds(0);
      return;
    }

    const updateCooldown = () => {
      const remaining = Math.max(0, Math.ceil((resendCooldownEndsAt - Date.now()) / 1000));
      setResendCooldownSeconds(remaining);
      if (remaining === 0) {
        if (intent) {
          removeSessionStorage(guestCheckoutStorageKey(intent, "magic-link-cooldown"));
        }
        setResendCooldownEndsAt(null);
      }
    };
    updateCooldown();
    const intervalId = window.setInterval(updateCooldown, 1_000);
    return () => window.clearInterval(intervalId);
  }, [intent, resendCooldownEndsAt]);

  async function requestMagicLink(event?: FormEvent) {
    event?.preventDefault();
    if (!intent || !sessionId || sending) return;
    if (resendCooldownEndsAt !== null && resendCooldownEndsAt > Date.now()) return;

    const normalizedEmail = email.trim();
    if (!normalizedEmail) {
      setMessage("needEmail");
      return;
    }

    setSending(true);
    setMessage("");
    const redirectTo =
      window.location.origin +
      "/checkout/claim?intent=" +
      encodeURIComponent(intent) +
      "&session_id=" +
      encodeURIComponent(sessionId);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: normalizedEmail,
        options: { emailRedirectTo: redirectTo, shouldCreateUser: true },
      });
      if (error) {
        setMessage("sendFailed");
        return;
      }

      const cooldownEndsAt = Date.now() + MAGIC_LINK_RESEND_COOLDOWN_SECONDS * 1_000;
      writeSessionStorage(guestCheckoutStorageKey(intent, "email"), normalizedEmail);
      writeSessionStorage(
        guestCheckoutStorageKey(intent, "magic-link-cooldown"),
        String(cooldownEndsAt),
      );
      setSent(true);
      setResendCooldownEndsAt(cooldownEndsAt);
    } catch {
      setMessage("sendFailed");
    } finally {
      setSending(false);
    }
  }

  const own = {
    "": words.badLink,
    generic: words.generic,
    needEmail: words.needEmail,
    sendFailed: words.sendFailed,
  };
  const answer = own[message as keyof typeof own] ?? paymentAnswer(message, words);
  const waitText = fillMessage(words.resendIn, { n: displayedCooldownSeconds });
  const [title, text] = {
    loading: [words.confirming, words.confirmingHint],
    pending: [words.waiting, words.guestWaitingHint],
    paid: sent ? [words.sent, words.sentHint] : [words.paid, words.paidHint],
    error: [words.notFound, answer],
  }[status] as [string, string];

  return (
    <CheckoutNotice
      title={title}
      text={text}
      problem={status === "error"}
      links={[
        ["/produtos", words.products],
        ["/auth", words.account],
      ]}
    >
      {status === "pending" ? (
        <Button type="button" onClick={() => void refresh()}>
          {words.again}
        </Button>
      ) : null}
      {status === "paid" && sent ? (
        <div className="store-row">
          <Button
            type="button"
            variant="outline"
            loading={sending}
            disabled={resendCooldownActive}
            onClick={() => void requestMagicLink()}
          >
            {resendCooldownActive ? waitText : words.resend}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={sending}
            onClick={() => {
              setSent(false);
              setMessage("");
            }}
          >
            {words.other}
          </Button>
          {message ? <p role="alert">{answer}</p> : null}
        </div>
      ) : null}
      {status === "paid" && !sent ? (
        <form className="store-row items-end" onSubmit={(event) => void requestMagicLink(event)}>
          <Field label={words.email} className="store-grow" error={message ? answer : undefined}>
            <Input
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setMessage("");
              }}
            />
          </Field>
          <Button type="submit" loading={sending} disabled={resendCooldownActive}>
            {resendCooldownActive ? waitText : words.send}
          </Button>
        </form>
      ) : null}
    </CheckoutNotice>
  );
}
