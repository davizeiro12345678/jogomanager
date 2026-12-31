import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

import { wordsAssetName, wordsRequest } from "../../scripts/translated-words-asset";

const i18n = import.meta.dirname;

describe("translated words as static files", () => {
  it("names the words of pages, scenes and saved texts, and leaves everything else alone", () => {
    expect(wordsAssetName("C:\\game\\src\\i18n\\pages\\guide-regras.en.ts")).toBe(
      "guide-regras.en.words.json",
    );
    expect(wordsAssetName("/game/src/i18n/scenes/es.ts")).toBe("scenes.es.words.json");
    expect(wordsAssetName("/game/src/i18n/saved/en.ts")).toBe("saved.en.words.json");
    for (const file of ["pages/home.ts", "pages/server.ts", "guide-shell/en.ts", "messages.ts"])
      expect(wordsAssetName(`/game/src/i18n/${file}`)).toBeNull();
  });

  it("loses nothing when the words travel as JSON", async () => {
    const pages = readdirSync(path.join(i18n, "pages")).filter((file) =>
      wordsAssetName(`/src/i18n/pages/${file}`),
    );
    expect(pages.length).toBeGreaterThan(30);
    for (const file of [
      ...pages.map((name) => `pages/${name}`),
      "saved/en.ts",
      "saved/es.ts",
      "scenes/en.ts",
      "scenes/es.ts",
    ]) {
      const { default: words } = (await import(path.join(i18n, file))) as { default: unknown };
      expect(JSON.parse(JSON.stringify(words)), file).toEqual(words);
    }
  });

  it("answers like the module it replaces, and fails like it", async () => {
    const run = new Function("fetch", `return ${wordsRequest('"/assets/x.json"')}`) as (
      fetch: unknown,
    ) => Promise<unknown>;
    const ok = vi.fn(async () => ({ ok: true, json: async () => ({ title: "Rules" }) }));
    await expect(run(ok)).resolves.toEqual({ default: { title: "Rules" } });
    expect(ok).toHaveBeenCalledWith("/assets/x.json");
    await expect(run(async () => ({ ok: false, status: 404 }))).rejects.toThrow("words 404");
  });
});
