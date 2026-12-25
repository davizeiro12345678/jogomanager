import { useEffect, useRef, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ConsentText } from "@/i18n/consent-messages";
import { getConfiguredSupabaseClient } from "@/integrations/supabase/client";
import { getFirebaseWebConfig } from "@/lib/firebase-config.functions";
import {
  disableFirebaseNotifications,
  enableFirebaseNotifications,
  hasFirebasePushDeviceToken,
  observeFirebasePushIdentity,
} from "@/lib/firebase-push";

type PushMessage = Extract<keyof ConsentText, `push_${string}`>;

/** `firebase-push` answers in Portuguese sentences; only these ask the player to act. */
const REASONS: [RegExp, PushMessage][] = [
  [/bloqueadas/, "push_blocked"],
  [/nova aba/, "push_newTab"],
  [/não suporta/, "push_unsupported"],
];

/** FCM notification permission is requested only by clicking the opt-in button. */
export function FirebasePushControl({ text }: { text: ConsentText }) {
  const [config, setConfig] = useState<Awaited<ReturnType<typeof getFirebaseWebConfig>> | null>(
    null,
  );
  const [signedIn, setSignedIn] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<PushMessage | "">("");
  const mountedRef = useRef(false);
  const identityVersionRef = useRef(0);
  const currentUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const supabase = getConfiguredSupabaseClient();
    if (!supabase) return;
    let mounted = true;
    const syncIdentity = (userId: string | null) => {
      const version = ++identityVersionRef.current;
      currentUserIdRef.current = userId;
      if (mounted) {
        setSignedIn(userId !== null);
        setEnabled(false);
        setMessage("");
      }
      void observeFirebasePushIdentity(userId)
        .then(() => {
          if (
            !mounted ||
            version !== identityVersionRef.current ||
            currentUserIdRef.current !== userId
          )
            return;
          setEnabled(hasFirebasePushDeviceToken(userId));
          setMessage("");
        })
        .catch(() => {
          if (
            mounted &&
            version === identityVersionRef.current &&
            currentUserIdRef.current === userId
          )
            setEnabled(false);
        });
    };
    mountedRef.current = true;
    const browserSupportsPush =
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      "PushManager" in window;
    if (browserSupportsPush) {
      void getFirebaseWebConfig()
        .then((config) => {
          if (
            mounted &&
            config.apiKey &&
            config.projectId &&
            config.appId &&
            config.messagingSenderId &&
            config.vapidPublicKey
          )
            setConfig(config);
        })
        .catch(() => undefined);
    }
    let authChanged = false;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      authChanged = true;
      syncIdentity(session?.user.id ?? null);
    });
    void supabase.auth
      .getUser()
      .then(({ data, error }) => {
        if (error || authChanged) return;
        const userId = data.user?.id ?? null;
        syncIdentity(userId);
      })
      .catch(() => undefined);
    return () => {
      mounted = false;
      mountedRef.current = false;
      identityVersionRef.current += 1;
      data.subscription.unsubscribe();
    };
  }, []);

  const change = async () => {
    if (busy || !config || !signedIn) return;
    const requestedVersion = identityVersionRef.current;
    const requestedUserId = currentUserIdRef.current;
    setBusy(true);
    try {
      const result = enabled
        ? await disableFirebaseNotifications()
        : await enableFirebaseNotifications(config);
      if (
        mountedRef.current &&
        requestedVersion === identityVersionRef.current &&
        requestedUserId === currentUserIdRef.current
      ) {
        setEnabled(result.enabled);
        setMessage(
          result.enabled === !enabled
            ? enabled
              ? "push_off"
              : "push_on"
            : (REASONS.find(([pattern]) => pattern.test(result.message))?.[1] ?? "push_failed"),
        );
      }
    } catch {
      if (
        mountedRef.current &&
        requestedVersion === identityVersionRef.current &&
        requestedUserId === currentUserIdRef.current
      )
        setMessage("push_failed");
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  return (
    <div>
      <h3>{text.push}</h3>
      <p>{!config ? text.pushUnavailable : signedIn ? text.pushOptional : text.pushSignIn}</p>
      <Button
        type="button"
        variant="outline"
        disabled={!config || !signedIn}
        loading={busy}
        onClick={() => void change()}
      >
        {enabled ? <BellOff aria-hidden="true" /> : <Bell aria-hidden="true" />}
        {enabled ? text.pushOff : text.pushOn}
      </Button>
      <p className="article-note" role="status">
        {message && text[message]}
      </p>
    </div>
  );
}
