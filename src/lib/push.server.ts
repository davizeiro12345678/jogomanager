/**
 * Server-only Firebase Cloud Messaging sends through the Lovable connector
 * gateway. Notifications are best-effort: an FCM outage must never block a
 * chat message or a club service, so callers use the fire-and-forget wrapper
 * and failures are logged, never thrown.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/database";
import { getServerEnv } from "./cloudflare-env.server";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";
/** Upper bound of device tokens contacted for a single event. */
export const MAX_TOKENS_PER_EVENT = 200;

export interface PushMessage {
  title: string;
  body: string;
  /** In-app path opened when the notification is tapped. */
  path?: string;
}

type PushAdmin = SupabaseClient<Database>;

/** True when FCM says the device token is gone and the stored row must be deleted. */
export function isDeadToken(status: number, body: string): boolean {
  if (status !== 404 && status !== 400) return false;
  if (status === 404 && body.trim() === "UNREGISTERED") return true;
  try {
    const { error } = JSON.parse(body) as {
      error?: { details?: { "@type"?: string; errorCode?: string }[]; message?: string };
    };
    const code = error?.details?.find(
      (detail) => detail["@type"] === "type.googleapis.com/google.firebase.fcm.v1.FcmError",
    )?.errorCode;
    return status === 404
      ? code === "UNREGISTERED"
      : code === "INVALID_ARGUMENT" && /registration token/i.test(error?.message ?? "");
  } catch {
    return false;
  }
}

function gatewayKeys(): { lovableKey: string; fcmKey: string } | null {
  const lovableKey = getServerEnv("LOVABLE_API_KEY");
  const fcmKey = getServerEnv("FIREBASE_MESSAGING_API_KEY");
  return lovableKey && fcmKey ? { lovableKey, fcmKey } : null;
}

/**
 * Keep the external gateway bounded: sequential delivery can otherwise block
 * one chat event for 200 network round-trips. Parallelism is intentionally
 * conservative to avoid overwhelming the Firebase connector.
 */
export const MAX_PARALLEL_PUSH_REQUESTS = 4;
export const PUSH_REQUEST_TIMEOUT_MS = 5_000;

export async function sendPushToTokens(
  tokens: readonly string[],
  message: PushMessage,
): Promise<{ sent: number; deadTokens: string[] }> {
  const keys = gatewayKeys();
  const deadTokens: string[] = [];
  if (!keys) return { sent: 0, deadTokens };

  const selectedTokens = tokens.slice(0, MAX_TOKENS_PER_EVENT);
  let nextIndex = 0;
  let sent = 0;
  let failed = 0;

  const worker = async (): Promise<void> => {
    while (nextIndex < selectedTokens.length) {
      const token = selectedTokens[nextIndex++]!;
      try {
        const res = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
          method: "POST",
          redirect: "manual",
          headers: {
            Authorization: `Bearer ${keys.lovableKey}`,
            "X-Connection-Api-Key": keys.fcmKey,
            "Content-Type": "application/json",
          },
          signal: AbortSignal.timeout(PUSH_REQUEST_TIMEOUT_MS),
          body: JSON.stringify({
            message: {
              token,
              notification: { title: message.title, body: message.body.slice(0, 300) },
              data: message.path ? { path: message.path } : undefined,
            },
          }),
        });
        if (res.ok) {
          sent += 1;
          continue;
        }
        // Only inspect the error to identify tokens that Firebase confirms are
        // invalid. No token, provider response body or credential is logged.
        if (isDeadToken(res.status, await res.text())) deadTokens.push(token);
        else failed += 1;
      } catch {
        // A stalled or rejected request must not suppress all other devices.
        failed += 1;
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(MAX_PARALLEL_PUSH_REQUESTS, selectedTokens.length) }, () =>
      worker(),
    ),
  );
  if (failed) console.error(`FCM indisponível para ${failed} dispositivo(s)`);
  return { sent, deadTokens };
}

/** Sends a push to every subscribed device of the given users; dead tokens are removed. */
export async function sendPushToUsers(
  admin: PushAdmin,
  userIds: readonly string[],
  message: PushMessage,
): Promise<void> {
  if (userIds.length === 0) return;
  const { data, error } = await admin
    .from("push_subscriptions")
    .select("id, token, user_id, updated_at")
    .in("user_id", [...userIds])
    .limit(MAX_TOKENS_PER_EVENT);
  if (error) {
    console.error("push_subscriptions lookup failed", error.message);
    return;
  }
  const tokens = (data ?? []).map((row) => row.token);
  const { deadTokens } = await sendPushToTokens(tokens, message);
  if (deadTokens.length === 0) return;
  const dead = new Set(deadTokens);
  for (const row of data ?? []) {
    if (!dead.has(row.token)) continue;
    // Only remove the registration observed before sending.
    const { error: cleanup } = await admin
      .from("push_subscriptions")
      .delete()
      .eq("id", row.id)
      .eq("token", row.token)
      .eq("user_id", row.user_id)
      .eq("updated_at", row.updated_at);
    if (cleanup) console.error("push token cleanup failed", cleanup.message);
  }
}

/** Fire-and-forget wrapper so callers never await or fail on push delivery. */
export function notifyUsers(
  admin: PushAdmin,
  userIds: readonly string[],
  message: PushMessage,
): void {
  sendPushToUsers(admin, userIds, message).catch((error: unknown) =>
    console.error("Push indisponível", error instanceof Error ? error.message : error),
  );
}
