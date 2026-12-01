import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("QuickLive translated accessible title", () => {
  it("announces the localized quick match title with both clubs", () => {
    const source = readFileSync(new URL("./QuickLive.tsx", import.meta.url), "utf8");
    const heading = source.match(/<h1\b[^>]*className="sr-only"[^>]*>[\s\S]*?<\/h1>/)?.[0];
    expect(heading).toBeDefined();
    expect(heading).toContain('{t("quick.title")}');
    expect(heading).toContain("{home.name} x {away.name}");
    expect(heading).not.toContain("Partida rápida:");
  });
});
