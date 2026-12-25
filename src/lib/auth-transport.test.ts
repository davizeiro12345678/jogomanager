import { describe, expect, it } from "vitest";
import { authMessages } from "@/i18n/auth-messages";
import { oauthTransport, socialAuthErrorKey } from "./auth-transport";

const socialAuthErrorMessage = (...failure: Parameters<typeof socialAuthErrorKey>) =>
  authMessages("pt-BR")[socialAuthErrorKey(...failure)];

describe("OAuth identity transport", () => {
  it.each([undefined, null, "", "supabase", "supabase-direct", "unknown", false, "lovable"])(
    "always keeps Supabase as the identity authority for mode %j",
    (mode) => {
      expect(oauthTransport(mode, "google")).toEqual({ kind: "supabase", provider: "google" });
      expect(oauthTransport(mode, "azure")).toEqual({ kind: "supabase", provider: "azure" });
      expect(oauthTransport(mode, "github")).toEqual({ kind: "supabase", provider: "github" });
    },
  );

  it("offers another configured method when a direct provider has no credentials", () => {
    expect(
      socialAuthErrorMessage(
        { code: "validation_failed", message: "Unsupported provider: provider is not enabled" },
        "in",
      ),
    ).toMatch(/indisponível.*Escolha outra/);
    expect(socialAuthErrorMessage({ code: "provider_disabled" }, "in")).toMatch(
      /indisponível.*Escolha outra/,
    );
  });

  it("preserves denied/invalid-credential errors without switching identity providers", () => {
    expect(socialAuthErrorMessage({ code: "invalid_credentials", status: 401 }, "in")).toMatch(
      /E-mail ou senha incorretos/,
    );
    expect(socialAuthErrorMessage({ code: "forbidden", status: 403 }, "in")).toMatch(
      /Não foi possível entrar agora/,
    );
    expect(socialAuthErrorMessage(new Error("secret token"), "in")).not.toContain("secret");
  });
});
