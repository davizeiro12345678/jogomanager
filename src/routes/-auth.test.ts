import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { I18nContext } from "@/i18n/context";
import type { Lang } from "@/i18n/locale-catalog";
import { translateBootstrap } from "@/i18n/bootstrap-messages";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthMethods } from "@/integrations/supabase/social-auth";
import { parseAuthMethods } from "@/integrations/supabase/social-auth";

const state = vi.hoisted(() => ({
  methods: null as AuthMethods | null,
  loading: false,
  error: null as string | null,
  retry: vi.fn(),
  passkeysSupported: true,
  configured: true,
}));

vi.mock("@/integrations/supabase/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/integrations/supabase/client")>();
  return {
    ...actual,
    getConfiguredSupabaseClient: () => (state.configured ? actual.supabase : null),
  };
});
vi.mock("@/hooks/useAuthMethods", () => ({ useAuthMethods: () => state }));
vi.mock("@/integrations/supabase/passkey-auth", () => ({
  supportsPasskeys: () => state.passkeysSupported,
  passkeyErrorKey: () => "err_passkey",
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options, useSearch: () => ({}) }),
  getRouteApi: () => ({ useSearch: () => ({}) }),
  useNavigate: () => vi.fn(),
  Link: ({ children, to }: { children: React.ReactNode; to: string }) =>
    createElement("a", { href: to }, children),
}));

// Exercise the real browser page, not the SSR-only placeholder of its route.
import { AuthPage } from "@/pages/auth";

function renderAuth(lang: Lang = "pt-BR") {
  return renderToStaticMarkup(
    createElement(
      I18nContext.Provider,
      {
        value: {
          lang,
          setLang: () => undefined,
          t: (key) => translateBootstrap(lang, key),
          dir: "ltr",
        },
      },
      createElement(AuthPage),
    ),
  );
}

beforeEach(() => {
  state.configured = true;
  state.methods = parseAuthMethods({
    external: {
      google: true,
      azure: true,
      discord: true,
      facebook: true,
      github: true,
      linkedin_oidc: true,
      spotify: true,
      figma: true,
      apple: false,
      email: true,
    },
    passkeys_enabled: true,
  });
  state.loading = false;
  state.error = null;
  state.passkeysSupported = true;
});

afterEach(() => vi.unstubAllEnvs());

describe("game login screen", () => {
  it("renders security verification when a public CAPTCHA site key is configured", () => {
    vi.stubEnv("VITE_AUTH_TURNSTILE_SITE_KEY", "synthetic-site-key");
    expect(renderAuth()).toContain("Verificação de segurança");
  });
  it.each([
    ["en", "Security verification"],
    ["es", "Verificación de seguridad"],
  ] as const)("localizes the CAPTCHA accessible label in %s", (lang, label) => {
    vi.stubEnv("VITE_AUTH_TURNSTILE_SITE_KEY", "synthetic-site-key");
    const markup = renderAuth(lang);
    expect(markup).toContain(`aria-label="${label}"`);
    expect(markup).not.toContain("Verificação de segurança");
  });
  it("renders an actionable unavailable state when the project is unconfigured", () => {
    state.configured = false;
    const markup = renderAuth();
    expect(markup).toContain('id="auth-unavailable-title"');
    expect(markup).toContain('href="/"');
    expect(markup).toContain('href="/new"');
    expect(markup).toContain("Continuar como convidado");
    expect(markup).not.toContain("auth-email");
  });

  it("renders all eight enabled providers together with email and passkeys", () => {
    const markup = renderAuth();
    for (const label of [
      "Google",
      "Microsoft",
      "Discord",
      "Facebook",
      "GitHub",
      "LinkedIn",
      "Spotify",
      "Figma",
    ]) {
      expect(markup).toContain(`Continuar com ${label}`);
    }
    expect(markup).not.toContain("Continuar com Apple");
    expect(markup).toContain("Entrar com chave de acesso");
    expect(markup).toContain("Entrar por link ou código de e-mail");
  });

  it("uses the game's Supabase login options without offering Lovable sign-in", () => {
    const markup = renderAuth();
    expect(markup).toContain("Continuar com Google");
    expect(markup).toContain("Continuar com GitHub");
    expect(markup).not.toContain("Continue with Lovable");
  });

  it("does not offer disabled email or passkey flows", () => {
    state.methods = parseAuthMethods({ external: { google: true, email: false } });
    const markup = renderAuth();
    expect(markup).not.toContain("auth-email");
    expect(markup).not.toContain("Entrar com chave de acesso");
    expect(markup).not.toContain("Não tem conta? Cadastre-se");
  });

  it("offers a retry on discovery failure without guessing providers", () => {
    state.methods = null;
    state.error = "Falha ao carregar";
    const markup = renderAuth();
    expect(markup).toContain("Tentar novamente");
    expect(markup).not.toContain("Continuar com Google");
  });

  it("does not render Supabase providers excluded by the verified login allowlist", () => {
    state.methods = parseAuthMethods({ external: { google: true, facebook: true, email: true } }, [
      "google",
    ]);
    const markup = renderAuth();
    expect(markup).toContain("Continuar com Google");
    expect(markup).not.toContain("Continuar com Facebook");
    expect(markup).toContain("Entrar com e-mail");
  });

  it("explains unsupported passkeys before starting a browser ceremony", () => {
    state.passkeysSupported = false;
    expect(renderAuth()).toContain("navegador com suporte a chaves de acesso");
  });

  it("keeps one main action: the form, or the first way in when email is off", () => {
    const main = (markup: string) =>
      [
        ...markup.matchAll(/<button[^>]*class="[^"]*\bbg-primary\b[^"]*"[^>]*>(.*?)<\/button>/g),
      ].map(([, content]) => content);
    expect(main(renderAuth())).toEqual(["Entrar com e-mail"]);
    state.methods = parseAuthMethods({ external: { google: true, github: true, email: false } });
    expect(main(renderAuth())).toEqual(["Continuar com Google"]);
  });

  it("keeps password managers and the show-password control working", () => {
    const markup = renderAuth();
    expect(markup).toMatch(/<label for="auth-email"/);
    expect(markup).toContain('autoComplete="email"');
    expect(markup).toContain('autoComplete="current-password"');
    expect(markup).toMatch(/aria-label="Mostrar senha" aria-pressed="false"/);
  });

  it.each([
    ["en", "Sign in with email", "Continue with Google"],
    ["es", "Entrar con correo", "Continuar con Google"],
  ] as const)("shows the whole screen in %s", (lang, submit, google) => {
    const markup = renderAuth(lang);
    expect(markup).toContain(`<main class="auth-stage`);
    expect(markup).toContain(`lang="${lang}"`);
    expect(markup).toContain(submit);
    expect(markup).toContain(google);
    expect(markup).not.toMatch(/Entrar com|Esqueci|Voltar ao jogo|Outras formas de entrar</);
  });
});
