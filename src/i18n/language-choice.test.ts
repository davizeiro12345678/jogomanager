import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { pickLanguage, readerLanguage, requestLanguage } from "./language-choice";
import { LANGUAGE_KEY, LANGUAGE_WAIT_SCRIPT } from "./language-wait";
import { languageDirection, pageLanguage } from "./page-language";

const PHONE =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36";
const asks = (language: string | null, agent = PHONE) =>
  requestLanguage(
    new Headers({ "user-agent": agent, ...(language && { "accept-language": language }) }),
  );

describe("language of the first page", () => {
  it.each([
    ["pt-BR,pt;q=0.9,en;q=0.8", "pt-BR"],
    ["pt-PT,pt;q=0.9", "pt-PT"],
    ["en-US,en;q=0.9", "en"],
    ["es-MX,es;q=0.9,en;q=0.8", "es"],
    ["ar-EG,ar;q=0.9", "ar"],
    ["fa-IR", "fa"],
    ["ur", "ur"],
  ])("answers %s with %s", (asked, language) => expect(asks(asked)).toBe(language));

  it("follows the order the reader prefers, not the order written", () => {
    expect(asks("en;q=0.4, es;q=0.9, pt-BR;q=0.7")).toBe("es");
    expect(asks("pt-BR;q=0, en;q=0.5")).toBe("en");
  });

  it("skips a language the game does not speak", () => {
    expect(asks("is-IS, es;q=0.5")).toBe("es");
    expect(asks("is-IS")).toBe("en");
  });

  it("stays in Portuguese when nobody asks for anything", () => {
    expect(asks(null)).toBe("pt-BR");
    expect(asks("*")).toBe("pt-BR");
    expect(requestLanguage(new Headers())).toBe("pt-BR");
  });

  it.each([
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "facebookexternalhit/1.1",
    "Twitterbot/1.0",
    "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)",
    "Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)",
  ])("gives the indexed Portuguese page to %s", (robot) =>
    expect(asks("en-US,en;q=0.9", robot)).toBe("pt-BR"),
  );

  it("does not take a Cubot phone for a robot", () => {
    expect(asks("en-GB", "Mozilla/5.0 (Linux; Android 13; CUBOT P80) Chrome/143.0 Mobile")).toBe(
      "en",
    );
  });
});

describe("language in the browser", () => {
  it("lets the choice saved on the device win", () => {
    expect(readerLanguage("es", ["en-US"])).toBe("es");
    expect(readerLanguage("pt-BR", ["en-US"])).toBe("pt-BR");
  });

  it("ignores a saved value it does not know", () => {
    expect(readerLanguage("klingon", ["es-AR"])).toBe("es");
    expect(readerLanguage(null, ["ar"])).toBe("ar");
  });

  it.each([["pt-BR", "en"], ["en-US", "pt"], ["xx", "es"], ["es-419"], ["ar", "en"], ["xx"]])(
    "agrees with the server for %s",
    (...asked) => expect(pickLanguage(asked)).toBe(asks(asked.join(","))),
  );

  it("turns the page around only for right-to-left scripts", () => {
    for (const lang of ["ar", "fa", "ur"] as const) expect(languageDirection(lang)).toBe("rtl");
    for (const lang of ["pt-BR", "en", "es", "ru"] as const)
      expect(languageDirection(lang)).toBe("ltr");
  });

  it("declares the language a page is really written in", () => {
    expect(pageLanguage("/dicas-de-gestao", "ar")).toBe("pt-BR");
    expect(pageLanguage("/dicas-de-gestao/", "en")).toBe("pt-BR");
    // Written in Portuguese, English and Spanish: an Arabic reader gets English, left to right.
    for (const path of ["/", "/sobre", "/tabelas", "/tabelas/serie-a", "/termos/", "/regras"]) {
      expect(pageLanguage(path, "ar")).toBe("en");
      expect(pageLanguage(path, "es")).toBe("es");
      expect(pageLanguage(path, "pt-BR")).toBe("pt-BR");
    }
    // The game's own menus speak every language and turn around with it.
    expect(pageLanguage("/dashboard", "ar")).toBe("ar");
  });
});

/** Runs the head script against the few things it reads, the way the browser does. */
function runWaitScript({ saved, shown }: { saved: string | null; shown?: string }) {
  const dataset: Record<string, string> = shown ? { uiLang: shown } : {};
  const document = { readyState: "loading", documentElement: { dataset } };
  const localStorage = { getItem: (key: string) => (key === LANGUAGE_KEY ? saved : null) };
  new Function("document", "localStorage", LANGUAGE_WAIT_SCRIPT)(document, localStorage);
  return () => "languageWait" in dataset;
}

describe("script that holds the page back", () => {
  afterEach(() => vi.useRealTimers());

  it("does nothing for who never chose a language or already has the right page", () => {
    expect(runWaitScript({ saved: null })()).toBe(false);
    expect(runWaitScript({ saved: null, shown: "en" })()).toBe(false);
    expect(runWaitScript({ saved: "pt-BR" })()).toBe(false);
    expect(runWaitScript({ saved: "en", shown: "en" })()).toBe(false);
  });

  it("hides the wrong language, and never for more than four seconds", () => {
    vi.useFakeTimers();
    const waiting = runWaitScript({ saved: "es", shown: "en" });
    expect(waiting()).toBe(true);
    vi.advanceTimersByTime(3999);
    expect(waiting()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(waiting()).toBe(false);
  });

  it("is what the stylesheet every page loads listens to", () => {
    const css = readFileSync(new URL("../design-system.css", import.meta.url), "utf8");
    expect(css).toMatch(/\[data-language-wait\] body \{\s*visibility: hidden;/);
  });

  it("survives a device that refuses storage", () => {
    const refuse = () => {
      throw new Error("denied");
    };
    expect(() =>
      new Function("document", "localStorage", LANGUAGE_WAIT_SCRIPT)(
        { readyState: "loading", documentElement: { dataset: {} } },
        { getItem: refuse },
      ),
    ).not.toThrow();
  });
});
