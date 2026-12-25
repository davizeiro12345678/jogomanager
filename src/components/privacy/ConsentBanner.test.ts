import { readFileSync } from "node:fs";
import { I18nContext } from "@/i18n/context";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ConsentBanner } from "./ConsentBanner";
import { runInNewContext } from "node:vm";
import { CONSENT_VISIBILITY_SCRIPT } from "@/lib/consent";

it("renders the initial consent question before downloading or hydrating JavaScript", () => {
  const html = renderToStaticMarkup(createElement(ConsentBanner));
  expect(html).toContain('role="region"');
  expect(html).toContain('aria-label="Privacidade"');
  expect(html).toContain("Só o essencial");
  expect(html).toContain("Aceitar");
});

it.each([
  null,
  "broken json",
  "{}",
  '{"decidedAt":null}',
  '{"decidedAt":12}',
  '{"decidedAt":""}',
  '{"decidedAt":"not-a-date"}',
])("keeps the question visible for missing or invalid decisions: %s", (stored) => {
  const styles: unknown[] = [];
  runInNewContext(CONSENT_VISIBILITY_SCRIPT, {
    localStorage: { getItem: () => stored },
    document: {
      readyState: "loading",
      createElement: () => ({}),
      head: { appendChild: (element: unknown) => styles.push(element) },
    },
  });
  expect(styles).toHaveLength(0);
});

it.each([false, true])(
  "hides a prior decision before paint without changing analytics=%s",
  (analytics) => {
    const stored = JSON.stringify({
      analytics,
      telemetry: analytics,
      decidedAt: "2026-10-20T00:00:00Z",
    });
    const styles: { nonce?: string; textContent?: string }[] = [];
    const localStorage = { getItem: (key: string) => (key === "pfm-consent-v1" ? stored : null) };
    runInNewContext(CONSENT_VISIBILITY_SCRIPT, {
      localStorage,
      document: {
        readyState: "loading",
        currentScript: { nonce: "page-nonce" },
        createElement: () => ({}),
        head: { appendChild: (element: (typeof styles)[number]) => styles.push(element) },
      },
    });
    expect(styles).toHaveLength(1);
    expect(styles[0]?.nonce).toBe("page-nonce");
    expect(styles[0]?.textContent).toContain("[data-pfm-consent-banner]");
    expect(styles[0]?.textContent).toContain("display:none");
  },
);

it.each(["interactive", "complete"])(
  "does not recreate the bootstrap when head scripts run after hydration: %s",
  (readyState) => {
    const styles: unknown[] = [];
    runInNewContext(CONSENT_VISIBILITY_SCRIPT, {
      localStorage: { getItem: () => '{"decidedAt":"2026-10-20T00:00:00Z"}' },
      document: {
        readyState,
        createElement: () => ({}),
        head: { appendChild: (element: unknown) => styles.push(element) },
      },
    });
    expect(styles).toHaveLength(0);
  },
);

it("disables both consent decisions in SSR until the client can persist them", () => {
  const html = renderToStaticMarkup(createElement(ConsentBanner));
  const buttons = html.match(/<button\b[^>]*>/g) ?? [];
  expect(buttons).toHaveLength(2);
  for (const button of buttons) expect(button).toMatch(/\bdisabled(?:=""|(?=\s|>))/);
});

it.each([
  ["en", "Privacy", "Accept", "Essential only"],
  ["es", "Privacidad", "Aceptar", "Solo lo esencial"],
] as const)("renders the consent prompt in %s", (lang, label, accept, essential) => {
  const value = { lang, setLang: () => undefined, t: (key: string) => key, dir: "ltr" as const };
  const html = renderToStaticMarkup(
    createElement(I18nContext.Provider, { value }, createElement(ConsentBanner)),
  );
  expect(html).toContain('aria-label="' + label + '"');
  expect(html).toContain(">" + accept + "</button>");
  expect(html).toContain(">" + essential + "</button>");
});

it("keeps the height of the server text when the reader's language arrives", () => {
  const spoken = (lang: "pt-BR" | "en") => {
    const value = { lang, setLang: () => undefined, t: (key: string) => key, dir: "ltr" as const };
    return renderToStaticMarkup(
      createElement(I18nContext.Provider, { value }, createElement(ConsentBanner)),
    );
  };
  // A translation with fewer lines would move the whole page after hydration.
  expect(spoken("en")).toMatch(
    /<p aria-hidden="true" class="invisible col-start-1 row-start-1">Usamos só o essencial/,
  );
  expect(spoken("pt-BR")).not.toContain("aria-hidden");
});

it("keeps the notice in the flow at every width, ahead of the page", () => {
  const html = renderToStaticMarkup(createElement(ConsentBanner));
  const classes = [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) => (m[1] ?? "").split(" "));
  // No breakpoint may lift it over the content again.
  expect(classes.filter((name) => /(?:^|:)(?:fixed|absolute|sticky|relative)$/.test(name))).toEqual(
    [],
  );
  const root = readFileSync(new URL("../RootLayout.tsx", import.meta.url), "utf8");
  expect(root.indexOf("<ConsentBanner />")).toBeLessThan(root.indexOf("<Outlet />"));
  // Nothing to reserve: a strip in the flow never hides the end of the page.
  const source = readFileSync(new URL("./ConsentBanner.tsx", import.meta.url), "utf8");
  expect(source).not.toMatch(/paddingBottom|--pfm-consent-height/);
});

it("gives a live match the window that the notice leaves, never the pitch under it", () => {
  const css = readFileSync(new URL("../game/match-interface.css", import.meta.url), "utf8");
  const about = css.match(/[^{}]*data-pfm-consent-banner[^{}]*\{[^}]*\}/g)?.join("\n") ?? "";
  expect(about).toContain("height: 100cqh");
  expect(about).toMatch(/flex-direction: column/);
  expect(about).not.toMatch(/position:|z-index|inset/);
  expect(css).toMatch(/body:has\(#conteudo \.quick-match\)/);
});
