import { useState } from "react";

import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { useAuthMethods } from "@/hooks/useAuthMethods";
import { useT } from "@/i18n/provider";
import { passkeyMessages, type PasskeyText } from "@/i18n/passkey-messages";
import { passkeySettingsMessages } from "@/i18n/passkey-settings-messages";
import { supabase } from "@/integrations/supabase/client";
import { passkeyErrorKey, supportsPasskeys } from "@/integrations/supabase/passkey-auth";

export function PasskeySettings() {
  const { lang } = useT();
  const words = passkeySettingsMessages(lang);
  const { methods, loading, error: settingsError, retry } = useAuthMethods();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<keyof PasskeyText | null>(null);
  const [registered, setRegistered] = useState(false);
  const supported = supportsPasskeys();

  async function register() {
    if (busy || !supported || !methods?.passkeys) return;
    setBusy(true);
    setError(null);
    setRegistered(false);
    try {
      const result = await supabase.auth.registerPasskey();
      if (result.error) throw result.error;
      setRegistered(true);
    } catch (cause) {
      setError(passkeyErrorKey(cause));
    } finally {
      setBusy(false);
    }
  }

  if (!loading && !settingsError && !methods?.passkeys) return null;
  return (
    <SectionCard
      title={words.title}
      state={
        loading
          ? { kind: "loading", label: words.loading }
          : settingsError
            ? { kind: "error", title: words.failed, onRetry: retry, retryLabel: words.retry }
            : undefined
      }
    >
      <div className="grid justify-items-start gap-4">
        <p className="text-sm text-muted-foreground">{words.hint}</p>
        <Button
          type="button"
          variant="outline"
          loading={busy}
          disabled={!supported}
          className="whitespace-normal"
          onClick={() => void register()}
        >
          {busy ? words.waiting : words.register}
        </Button>
        {supported ? null : <p className="text-sm text-muted-foreground">{words.unsupported}</p>}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {passkeyMessages(lang)[error]}
          </p>
        ) : null}
      </div>
      <p role="status" className="text-sm text-primary [&:not(:empty)]:mt-4">
        {registered ? words.done : null}
      </p>
    </SectionCard>
  );
}
