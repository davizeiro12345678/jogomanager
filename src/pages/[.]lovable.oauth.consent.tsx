import { friendlyError } from "@/lib/friendly-error";
import { Link } from "@tanstack/react-router";

import { getRouteApi } from "@tanstack/react-router";
import { useState } from "react";

import { appConsentMessages } from "@/i18n/app-consent-messages";
import { useT } from "@/i18n/context";
import { fillMessage } from "@/i18n/feature-messages";

const Route = getRouteApi("/.lovable/oauth/consent");

function validateOAuthRedirectUrl(target: string | undefined): string | null {
  if (!target) return null;
  try {
    const parsed = new URL(target);
    if (parsed.username || parsed.password) return null;
    if (parsed.protocol === "https:") return parsed.href;
    if (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "[::1]")
    ) {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function Consent() {
  const details = Route.useLoaderData();
  const { authorization_id } = Route.useSearch();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const words = appConsentMessages(useT().lang);
  const app = details?.client?.name ?? words.someApp;

  async function decide(approve: boolean) {
    setBusy(true);
    const { supabase } = await import("@/integrations/supabase/client");
    const { data, error } = approve
      ? await supabase.auth.oauth.approveAuthorization(authorization_id)
      : await supabase.auth.oauth.denyAuthorization(authorization_id);
    if (error) {
      setBusy(false);
      setError(friendlyError(error, words.failed));
      return;
    }
    const result = data as { redirect_url?: string; redirect_to?: string } | null;
    const target = result?.redirect_url ?? result?.redirect_to;
    const safeTarget = validateOAuthRedirectUrl(target);
    if (!safeTarget) {
      setBusy(false);
      setError(target ? words.badRedirect : words.noRedirect);
      return;
    }
    window.location.href = safeTarget;
  }

  return (
    <main className="pitch-bg flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border/60 bg-card/85 p-6 backdrop-blur-xl">
        <Link to="/" className="font-display text-xs uppercase tracking-[0.3em] text-primary">
          Manager 3D
        </Link>
        <h1 className="mt-2 font-display text-2xl">{fillMessage(words.title, { app })}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{fillMessage(words.text, { app })}</p>
        <p className="mt-2 text-xs text-muted-foreground">{words.limits}</p>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-2">
          <button
            disabled={busy}
            onClick={() => decide(true)}
            className="flex-1 rounded-lg bg-primary px-4 py-3 font-display text-sm uppercase tracking-widest text-primary-foreground transition hover:brightness-110 disabled:opacity-60"
          >
            {words.approve}
          </button>
          <button
            disabled={busy}
            onClick={() => decide(false)}
            className="flex-1 rounded-lg border border-border px-4 py-3 font-display text-sm uppercase tracking-widest text-foreground transition hover:bg-secondary disabled:opacity-60"
          >
            {words.cancel}
          </button>
        </div>
      </div>
    </main>
  );
}
