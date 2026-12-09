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
  expect(html).toContain('role="dialog"');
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

it("keeps the mobile consent banner in normal flow, ahead of game content", () => {
  const html = renderToStaticMarkup(createElement(ConsentBanner));
  expect(html).toMatch(/class="relative [^"]*sm:fixed/);
  expect(html).not.toMatch(/class="[^"]*\s+fixed\s/);
  const root = readFileSync(new URL("../RootLayout.tsx", import.meta.url), "utf8");
  expect(root.indexOf("<ConsentBanner />")).toBeLessThan(root.indexOf("<Outlet />"));
});

it("keeps the first-visit banner above the nested live-match canvas", () => {
  const css = readFileSync(new URL("../game/match-interface.css", import.meta.url), "utf8");
  expect(css).toMatch(
    /\[data-pfm-consent-banner\]:has\(\+\s*#conteudo\s+\.quick-match\)\s*\{\s*position:\s*static/,
  );
  expect(css).toMatch(/body:has\(#conteudo \.quick-match\)/);
});

it("docks the desktop banner bottom-right and reserves --pfm-consent-height for corner controls", () => {
  const html = renderToStaticMarkup(createElement(ConsentBanner));
  expect(html).toContain("sm:inset-x-auto");
  expect(html).toContain("sm:end-4");
  expect(html).toContain("sm:bottom-4");
  expect(html).toContain("sm:mx-0");
  expect(html).toContain("sm:my-0");
  expect(html).not.toContain("sm:inset-x-3");
  expect(html).not.toContain("sm:mx-auto");

  const source = readFileSync(new URL("./ConsentBanner.tsx", import.meta.url), "utf8");
  expect(source).toMatch(
    /setProperty\("--pfm-consent-height",\s*`\$\{Math\.ceil\(height \+ 16\)\}px`\)/,
  );
  expect(source).toMatch(/setProperty\("--pfm-consent-height",\s*"0px"\)/);

  const accessibilityCss = readFileSync(
    new URL("../accessibility/accessibility.css", import.meta.url),
    "utf8",
  );
  expect(accessibilityCss).toMatch(
    /@media \(min-width: 640px\)\s*\{[^}]*\.public-reading-controls\s*\{[^}]*var\(--pfm-consent-height,\s*0px\)/s,
  );
  expect(accessibilityCss).toMatch(
    /:root:has\(\[data-pfm-consent-banner\]\):not\(:has\(#pfm-consent-bootstrap\)\)\s*\{\s*--pfm-consent-height:\s*[^;]+;/s,
  );
  expect(accessibilityCss).toMatch(
    /@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*\.public-reading-controls\s*\{[^}]*transition:\s*none;/s,
  );
});
