import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("QuickLive translated accessible title", () => {
  it("announces the localized quick match title with both clubs", () => {
    const source = readFileSync(new URL("./QuickLive.tsx", import.meta.url), "utf8");
    const heading = source.match(/<h1\b[^>]*className="sr-only"[^>]*>[\s\S]*?<\/h1>/)?.[0];
    expect(heading).toBeDefined();
    expect(heading).toContain('title: t("quick.title")');
    expect(heading).toMatch(/home: home\.name,\s*away: away\.name/);
    expect(heading).not.toContain("Partida rápida:");
  });
});

describe("Quick match interaction starts in an operable state", () => {
  it("keeps the server-rendered Start button visibly busy and disabled until hydration", () => {
    const source = readFileSync(new URL("./QuickMatchPage.tsx", import.meta.url), "utf8");
    expect(source).toMatch(
      /useSyncExternalStore\(subscribeHydration, clientHydrated, serverHydrated\)/,
    );
    expect(source).toContain("const serverHydrated = () => false;");
    expect(source).toContain("const clientHydrated = () => true;");
    expect(source).toContain("disabled={!hydrated || catalogLoading || myClub === oppClub}");
    expect(source).toContain("aria-busy={!hydrated}");
  });

  it("moves focus into the event feed, and returns it to More Controls on close", () => {
    const source = readFileSync(new URL("./QuickLive.tsx", import.meta.url), "utf8");
    expect(source).toMatch(
      /useLayoutEffect\(\(\) => \{\s*if \(showEvents\) eventFeedClose\.current\?\.focus\(\{ preventScroll: true \}\);\s*\}, \[showEvents\]\)/,
    );
    expect(source).toMatch(
      /className="match-quick-feed">\s*<div[\s\S]*?<button\s*ref=\{eventFeedClose\}[\s\S]*?setShowEvents\(false\);\s*toolsTrigger\.current\?\.focus\(\);/,
    );
  });
});
