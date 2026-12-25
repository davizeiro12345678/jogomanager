import type { Lang } from "@/i18n/locale-catalog";
import { passkeyMessages, type PasskeyText } from "@/i18n/passkey-messages";

export function supportsPasskeys(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    typeof PublicKeyCredential !== "undefined" &&
    typeof navigator.credentials?.get === "function" &&
    typeof navigator.credentials?.create === "function"
  );
}

/** Name of the message in `passkey-messages.ts` that explains the failure. */
export function passkeyErrorKey(error: unknown): keyof PasskeyText {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  const name = error && typeof error === "object" && "name" in error ? String(error.name) : "";
  if (name === "NotAllowedError" || code === "ERROR_CEREMONY_ABORTED")
    return "err_passkeyCancelled";
  if (code === "captcha_failed") return "err_passkeyCaptcha";
  if (code === "passkey_disabled") return "err_passkeyOff";
  if (name === "SecurityError" || code === "ERROR_INVALID_RP_ID") return "err_passkeySite";
  return "err_passkey";
}

/** The sentence itself, for a caller that keeps text instead of the name. */
export const passkeyErrorMessage = (error: unknown, lang: Lang = "pt-BR"): string =>
  passkeyMessages(lang)[passkeyErrorKey(error)];
