import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { accountSecurityMessages } from "@/i18n/account-security-messages";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";

vi.mock("@/integrations/supabase/client", () => ({
  getConfiguredSupabaseClient: () => null,
  supabase: {},
}));
vi.mock("@/components/game/GameShell", () => ({ GameShell: () => null }));

import { AccountNotice } from "./AccountNotice";
import { AuthenticatorSettings } from "./AuthenticatorSettings";
import { MfaChallenge } from "./MfaChallenge";
import { PhoneAuthPanel } from "./PhoneAuthPanel";
import { VerifiedPhoneSettings } from "./VerifiedPhoneSettings";

const render = (element: ReactElement, lang: Lang = "pt-BR") =>
  renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      { value: { lang, setLang: () => undefined, t: (key) => key, dir: "ltr" } },
      element,
    ),
  );
const signIn = createElement(PhoneAuthPanel, { onSignedIn: async () => undefined });

describe("account security panels", () => {
  it("interrupts the screen reader only for a failure", () => {
    const text = accountSecurityMessages("pt-BR");
    const role = (name: keyof typeof text | "") =>
      render(createElement(AccountNotice<keyof typeof text>, { text, name })).match(
        /role="(\w+)"/,
      )?.[1];
    expect(role("err_mfaCode")).toBe("alert");
    expect(role("ok_app")).toBe("status");
    expect(role("codeSent")).toBe("status");
    expect(role("")).toBeUndefined();
  });

  it("waits for the confirmation methods and always lets the player leave", () => {
    const page = render(createElement(MfaChallenge, { onVerified: () => undefined }));
    expect(page).toContain('aria-busy="true"');
    expect(page).toContain('<h1 id="mfa-title"');
    expect(page).toContain("Sair desta conta");
    expect(page).not.toContain("<form");
    expect(
      render(createElement(MfaChallenge, { onVerified: () => undefined, heading: "h2" })),
    ).toContain('<h2 id="mfa-title"');
  });

  it("keeps the phone keyboard, autofill and length limits", () => {
    for (const panel of [signIn, createElement(VerifiedPhoneSettings)]) {
      const markup = render(panel);
      expect(markup).toMatch(/<input[^>]*type="tel"[^>]*autoComplete="tel"[^>]*maxLength="16"/);
      expect(markup).toMatch(/<input[^>]*type="tel"[^>]*required=""/);
    }
  });

  it.each(["en", "es"] as const)("speaks %s in every panel", (lang) => {
    const text = accountSecurityMessages(lang);
    expect(render(signIn, lang)).toContain(text.phoneSignInHint);
    expect(render(createElement(VerifiedPhoneSettings), lang)).toContain(text.accountPhoneNone);
    expect(render(createElement(AuthenticatorSettings), lang)).toContain(text.appHint);
  });
});
