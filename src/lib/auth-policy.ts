export { safeAuthNext } from "./auth-next";

export type AuthMode = "in" | "up" | "reset" | "update" | "magic";

/** Provider codes the player can act on; anything else gets a general message. */
const KNOWN_CODES = [
  "invalid_credentials",
  "email_not_confirmed",
  "user_already_exists",
  "weak_password",
  "same_password",
  "signup_disabled",
  "over_email_send_rate_limit",
  "over_request_rate_limit",
  "provider_disabled",
  "otp_expired",
  "otp_disabled",
  "captcha_failed",
] as const;

/** Names of messages in `auth-messages.ts`; a raw provider answer never reaches the screen. */
export type AuthErrorKey = `err_${(typeof KNOWN_CODES)[number] | "signIn" | "request"}`;

/** Callback URLs may report an expired email link or a failed OAuth code exchange. */
export function authCallbackErrorKey(
  errorCode: unknown,
  errorDescription: unknown,
): "err_callbackEmail" | "err_callbackProvider" {
  const code = typeof errorCode === "string" ? errorCode.trim().toLowerCase() : "";
  const description =
    typeof errorDescription === "string" ? errorDescription.trim().toLowerCase() : "";
  const emailLinkError =
    code.startsWith("otp_") ||
    code === "email_not_confirmed" ||
    /(?:e-?mail).*(?:link|code|confirm|expir)|(?:link|code).*(?:expir|invalid)/.test(description);

  return emailLinkError ? "err_callbackEmail" : "err_callbackProvider";
}

export function authErrorKey(error: unknown, mode: AuthMode): AuthErrorKey {
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  const known = KNOWN_CODES.find((item) => item === code);
  if (known) return `err_${known}`;
  return mode === "in" ? "err_signIn" : "err_request";
}
