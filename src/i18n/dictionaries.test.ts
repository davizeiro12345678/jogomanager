import { readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  checkDictionary,
  problemsOf,
  publishedLanguages,
  readCatalogs,
  readDictionary,
  textsOf,
} from "../../scripts/i18n-coverage.mjs";
import type { Dictionary } from "./dictionary";
import type { FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-identifiers";

const catalog: FeatureMessages<"play" | "home" | "side" | "points"> = {
  pt: { play: "Jogar", home: "Início", side: "Mandante", points: "{n} pontos" },
  en: { play: "Play", home: "Home", side: "Home", points: "{n} points" },
  es: { play: "Jugar", home: "Inicio", side: "Local", points: "{n} puntos" },
};
const words: Dictionary = {
  Play: "Zagraj",
  Home: { Início: "Strona główna", Mandante: "Gospodarze" },
  "{n} points": "{n, plural, one {# punkt} few {# punkty} other {# punktów}}",
};
const reported = vi.hoisted(() => vi.fn());
vi.mock("@/lib/silent-errors", () => ({ reportSilent: reported }));

// The languages in use are kept per page load: each test starts a new one.
let messages: typeof import("./feature-messages");
let register: typeof import("./dictionary").registerDictionary;
beforeEach(async () => {
  vi.resetModules();
  messages = await import("./feature-messages");
  register = (await import("./dictionary")).registerDictionary;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.doUnmock("cloudflare:workers");
  reported.mockClear();
});

describe("words of the other languages", () => {
  it("cost nothing to who reads Portuguese, English or Spanish: the catalog itself is given", () => {
    register("pl", words);
    expect(messages.featureMessages("pt-BR", catalog)).toBe(catalog.pt);
    expect(messages.featureMessages("en", catalog)).toBe(catalog.en);
    expect(messages.featureMessages("es", catalog)).toBe(catalog.es);
  });

  it("are English before the dictionary and the language of the reader after it", () => {
    expect(messages.featureMessages("pl", catalog)).toBe(catalog.en);
    register("pl", words);
    const said = messages.featureMessages("pl", catalog);
    expect(said.play).toBe("Zagraj");
    // One English word, two things: Portuguese tells them apart.
    expect([said.home, said.side]).toEqual(["Strona główna", "Gospodarze"]);
    expect(messages.featureMessages("pl", catalog)).toBe(said);
    expect(messages.featureMessages("fr", catalog)).toBe(catalog.en);
  });

  it("keep the English text, or the Portuguese one in Portugal, when the dictionary misses it", () => {
    register("de", { Play: "Spielen" });
    register("pt-PT", { "{n} points": "{n} pts" });
    expect(messages.featureMessages("de", catalog)).toEqual({ ...catalog.en, play: "Spielen" });
    expect(messages.featureMessages("pt-PT", catalog)).toEqual({
      ...catalog.pt,
      points: "{n} pts",
    });
  });

  it("reach the texts of a whole page, whatever its shape", () => {
    const en = { title: "Play", steps: [{ name: "Home" }, { name: "Away" }], notes: ["Play"] };
    const pt = {
      title: "Jogar",
      steps: [{ name: "Mandante" }, { name: "Fora" }],
      notes: ["Jogar"],
    };
    register("pl", words);
    expect(messages.translateWords("pl", en, { en, pt })).toEqual({
      title: "Zagraj",
      steps: [{ name: "Gospodarze" }, { name: "Away" }],
      notes: ["Zagraj"],
    });
  });

  it("choose the form each language uses for an amount", () => {
    register("pl", words);
    const { points } = messages.featureMessages("pl", catalog);
    const say = (n: number | string) => messages.fillMessage(points, { n });
    expect([1, 3, 5, 22].map(say)).toEqual(["1 punkt", "3 punkty", "5 punktów", "22 punkty"]);
    expect(messages.fillMessage(points, {})).toBe(points);
    const en = { out: "{n, plural, one {# week} other {# weeks}} out" };
    const pt = { out: "Fora por {n, plural, one {# semana} other {# semanas}}" };
    const weeks = (lang: Lang) =>
      messages.fillMessage(messages.translateWords(lang, en, { en, pt }).out, { n: 21 });
    // Russian says 21 with the form of 1; the sentence is still English here.
    register("ru", { Play: "Играть" });
    expect(weeks("ru")).toBe("21 weeks out");
    register("ru", {
      [en.out]:
        "{n, plural, =0 {Готов} one {# неделя} few {# недели} other {# недель} } без {team}",
    });
    expect(weeks("ru")).toBe("21 неделя без {team}");
    expect(messages.fillMessage("{n} pontos de {total}", { n: 3 })).toBe("3 pontos de {total}");
  });

  it("tell the page which language and direction they are really in", () => {
    expect(messages.wordsIn("ar")).toEqual({ lang: "en", dir: "ltr" });
    register("ar", { Play: "العب" });
    register("fr", { Play: "Jouer" });
    expect(messages.wordsIn("ar")).toEqual({ lang: "ar", dir: "rtl" });
    expect(messages.wordsIn("fr")).toEqual({ lang: "fr", dir: "ltr" });
    expect(messages.wordsIn("pt-BR")).toEqual({ lang: "pt", dir: "ltr" });
    expect(messages.fixedDecimals(7.3, 1, "fr")).toBe("7,3");
    // One kind of digit on the screen: the scoreboard draws 0 to 9.
    expect(messages.fixedDecimals(7.3, 1, "ar")).toBe("7.3");
  });
});

describe("dictionary file", () => {
  const load = async (lang: Lang, options?: import("./dictionary-loader").DictionaryOptions) =>
    (await import("./dictionary-loader")).loadDictionary(lang, options);

  it("arrives with the pack of the language, in one step", async () => {
    const { loadLocalePack } = await import("./locale-pack-loader");
    const { offlineMessages } = await import("./offline-messages");
    expect((await loadLocalePack("fr"))["nav.finances"]).toBeTruthy();
    expect(messages.featureMessages("fr", offlineMessages).synced).toBe("Synchronisé");
  });

  it("is downloaded once by the browser, as a file and not as code", async () => {
    vi.stubEnv("SSR", false);
    const fetched = vi.fn(async (_path: string) => Response.json({ Play: "Jouer" }));
    vi.stubGlobal("fetch", fetched);
    await load("fr");
    await load("fr");
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(fetched.mock.calls[0]![0]).toMatch(/fr\.words\.json/);
    expect(messages.featureMessages("fr", catalog).play).toBe("Jouer");
  });

  it("is asked to the static files of the Worker when the server draws the page", async () => {
    vi.stubEnv("DEV", false);
    const asked = vi.fn(async (_url: URL) => Response.json({ Play: "Jouer" }));
    vi.doMock("cloudflare:workers", () => ({ env: { ASSETS: { fetch: asked } } }));
    await load("fr");
    expect(asked.mock.calls[0]![0].pathname).toMatch(/fr\.words\.json/);
    expect(messages.featureMessages("fr", catalog).play).toBe("Jouer");
  });

  it.each([
    ["is missing", async () => Promise.reject(new Error("offline"))],
    ["is empty", async () => ({})],
    ["has a blank text", async () => ({ Play: " " })],
    ["is not a dictionary", async () => ({ Play: 3 })],
    ["has a blank sense", async () => ({ Home: { Início: "" } })],
  ])("leaves English on the screen when it %s", async (_, read) => {
    await load("fr", { read });
    expect(messages.hasDictionary("fr")).toBe(false);
    expect(messages.featureMessages("fr", catalog)).toBe(catalog.en);
    expect(reported).toHaveBeenCalledTimes(1);
  });

  it("does not hold the page on a slow network, and serves the next screens when it arrives", async () => {
    let deliver = (_: unknown) => undefined as void;
    const read = () => new Promise<unknown>((resolve) => (deliver = resolve));
    await load("fr", { read, patience: 5 });
    expect(messages.featureMessages("fr", catalog)).toBe(catalog.en);
    deliver({ Play: "Jouer" });
    await vi.waitFor(() => expect(messages.featureMessages("fr", catalog).play).toBe("Jouer"));
    expect(reported).not.toHaveBeenCalled();
  });

  it("is not asked for a language that has none, and a reader who left reports nothing", async () => {
    const read = vi.fn(async () => Promise.reject(new Error("aborted")));
    await load("es", { read });
    expect(read).not.toHaveBeenCalled();
    await load("fr", { read, signal: AbortSignal.abort() });
    expect(reported).not.toHaveBeenCalled();
  });
});

describe("translations on disk", () => {
  const languages = publishedLanguages();
  const { catalogs } = readCatalogs();

  it("belong to published languages, never to the drafts", () => {
    expect(languages).toHaveLength(23);
    for (const file of readdirSync(join(import.meta.dirname, "dictionaries")))
      expect(languages.map((lang) => `${lang}.words.json`)).toContain(file);
  });

  it("keep the {markers}, the <tags>, the names and the plural forms of their language", () => {
    expect(languages.flatMap((lang) => checkDictionary(lang, readDictionary(lang)))).toEqual([]);
  });

  it("come from a list that reads every catalog of the game", () => {
    // A text here is not written as plain words, and 23 languages would never get it.
    expect(catalogs.flatMap(({ unread, file }) => unread.map((key) => `${file} ${key}`))).toEqual(
      [],
    );
    expect(catalogs.length).toBeGreaterThan(80);
    expect(textsOf(catalogs).length).toBeGreaterThan(2500);
  });

  it("start from Portuguese, English and Spanish texts that agree with each other", () => {
    const problems = catalogs.flatMap(({ file, entries }) =>
      entries.flatMap(({ key, en, ...others }) =>
        (["pt", "es"] as const).flatMap((lang) =>
          // Blank Portuguese means the game already has its own sentence for it.
          others[lang] === "" && lang === "pt"
            ? []
            : problemsOf(lang, en, others[lang]).map((one) => `${file} ${key} ${lang}: ${one}`),
        ),
      ),
    );
    expect(problems).toEqual([]);
  });
});
