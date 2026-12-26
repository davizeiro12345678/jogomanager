import { createElement } from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";

import { I18nContext } from "./context";
import { featureMessages } from "./feature-messages";
import { isCrawler } from "./guide-lang";
import { GuideTable, GuideText } from "./guide-text";
import {
  guideMessages,
  guideQuestions,
  hasGuideWords,
  loadGuideWords,
  numbered,
  type Guide,
  type GuideWords,
} from "./guide-words";
import type { Lang } from "./locale-catalog";

const LOCALES = ["pt", "en", "es"] as const;
const LANGS = { pt: "pt-BR", en: "en", es: "es" } as const satisfies Record<string, Lang>;

const catalogs = import.meta.glob<GuideWords>("./guide-*/{pt,en,es}.ts", { import: "default" });
const guides = import.meta.glob<Guide>("./guide-*/index.ts", { import: "default" });
const pages = import.meta.glob<Record<string, () => React.ReactNode>>("../pages/*.tsx");
const routes = Object.keys(import.meta.glob("../routes/**/*.tsx")).map((file) =>
  file
    .replace(/^\.\.\/routes(.*)\.tsx$/, "$1")
    .replaceAll(".", "/")
    .replace(/(.)\/index$/, "$1"),
);
const slugs = Object.keys(guides).map((file) => /guide-(.*)\/index/.exec(file)![1]!);

/** Words that only appear in a state the first drawing of the page does not have. */
const LATER: Record<string, readonly string[]> = {
  "perguntas-frequentes": ["none", "foundOne", "found", "catalogPrice"],
};

/** What would tell a reader that nobody translated the sentence, or that it breaks the glossary. */
const FOREIGN = {
  en: /(?<!\p{L})(não|você|também|são|uma|jogo|partida|elenco|lineups?|defense|colors?|favorites?|soccer|rosters?|salar(y|ies)|locker room|corner kicks?)(?!\p{L})/iu,
  es: /[ãõ]|ção|(?<!\p{L})(você|uma|jogo|elenco|pelota|cancha|móvil|celular|ordenador|vosotros|plantel|hinchada|mánager|volantes?|sueldos?)(?!\p{L})/iu,
};

const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m[1]!).sort();
const marks = (text: string) => ({
  values: all(text, /\{(\w+)\}/g),
  links: all(text, /\]\(([^)]+)\)/g),
  strong: all(text, /\*\*(.+?)\*\*/g).length,
});
const plain = (text: string) =>
  text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

const say = (lang: Lang) => ({
  lang,
  setLang: () => undefined,
  t: (key: string) => key,
  dir: "ltr" as const,
});

async function draw(slug: string, lang: Lang): Promise<string> {
  const component = Object.values(await pages[`../pages/${slug}.tsx`]!()).find(
    (value) => typeof value === "function",
  )!;
  const root = createRootRoute({ component: Outlet });
  const page = createRoute({
    getParentRoute: () => root,
    path: `/${slug}`,
    loader: () => ({ leagues: [] }),
    component,
  });
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: [`/${slug}`] }),
    isServer: true,
  });
  await router.load();
  return renderToString(
    createElement(
      I18nContext.Provider,
      { value: say(lang) },
      createElement(RouterProvider, { router } as never),
    ),
  )
    .replace(/<!--.*?-->/g, "")
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&");
}

describe.each(slugs)("guide: %s", (slug) => {
  const read = (locale: string) => catalogs[`./guide-${slug}/${locale}.ts`]!();

  it("says the same things in the three languages", async () => {
    const [pt, en, es] = await Promise.all(LOCALES.map(read));
    const wrong: string[] = [];
    for (const [locale, words] of Object.entries({ en: en!, es: es! })) {
      expect(Object.keys(words).sort(), locale).toEqual(Object.keys(pt!).sort());
      for (const [key, original] of Object.entries(pt!)) {
        const text = words[key]!;
        const length = plain(text).length / plain(original).length;
        if (text.trim() !== text || !text) wrong.push(`${locale} ${key}: empty or loose spaces`);
        if (JSON.stringify(marks(text)) !== JSON.stringify(marks(original)))
          wrong.push(`${locale} ${key}: other values, links or strong words`);
        if (original.length > 60 && (text === original || length < 0.55 || length > 1.6))
          wrong.push(`${locale} ${key}: ${length.toFixed(2)} of the original`);
        const foreign = FOREIGN[locale as "en" | "es"].exec(plain(text));
        if (foreign) wrong.push(`${locale} ${key}: "${foreign[0]}"`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("links only to pages of the site", async () => {
    const links = Object.values(await read("pt")).flatMap((text) => marks(text).links);
    const inside = links.filter((link) => link.startsWith("/"));
    expect(inside.filter((link) => !routes.includes(link.split("#")[0]!))).toEqual([]);
    expect(links.filter((link) => !/^(\/|https:\/\/)/.test(link))).toEqual([]);
  });
});

describe.each(slugs.filter((slug) => pages[`../pages/${slug}.tsx`]))("page: %s", (slug) => {
  it.each(LOCALES)("shows every word in %s", { timeout: 60_000 }, async (locale) => {
    const words = await catalogs[`./guide-${slug}/${locale}.ts`]!();
    const guide = await guides[`./guide-${slug}/index.ts`]!();
    expect(guide.id).toBe(`guide-${slug}`);
    await loadGuideWords(guide, locale);
    const html = await draw(slug, LANGS[locale]);
    const text = html.replace(/<[^>]*>/g, "");
    const missing = Object.entries(words).filter(
      ([key, message]) =>
        !LATER[slug]?.includes(key) &&
        !plain(message)
          .split(/\{\w+\}/)
          .every((piece) => text.includes(piece) || html.includes(`="${piece}"`)),
    );
    // The frame has words for every level and mode; a page shows its own.
    const unused = missing.map(([key]) => key).filter((key) => !key.startsWith("shell."));
    expect(unused).toEqual([]);
    expect(text).not.toMatch(/\{\w+\}|undefined|\*\*|\]\(/);
    for (const [, id] of html.matchAll(/href="#([\w-]+)"/g)) expect(html).toContain(`id="${id}"`);
  });
});

describe("words of a reading page", () => {
  const pack = (title: string) => Promise.resolve({ default: { title } });
  const page = (id: string, en: () => ReturnType<typeof pack>): Guide<"title"> => ({
    id,
    pt: { title: "Impedimento" },
    load: { en, es: () => pack("Fuera de juego") },
  });
  const title = (guide: Guide<"title">, lang: Lang) =>
    featureMessages(lang, guideMessages(guide)).title;
  afterEach(() => vi.restoreAllMocks());

  it("starts in Portuguese and downloads a language once, for who reads in it", async () => {
    const en = vi.fn(() => pack("Offside"));
    const guide = page("test-once", en);
    expect(hasGuideWords(guide, "pt")).toBe(true);
    expect(title(guide, "en")).toBe("Impedimento");
    await loadGuideWords(guide, "pt");
    expect(en).not.toHaveBeenCalled();
    await Promise.all([loadGuideWords(guide, "en"), loadGuideWords(guide, "en")]);
    await loadGuideWords(guide, "en");
    expect(en).toHaveBeenCalledOnce();
    expect(title(guide, "en")).toBe("Offside");
    // Every other language reads the English until its own words are plugged in.
    expect(title(guide, "de")).toBe("Offside");
    expect(title(guide, "pt-BR")).toBe("Impedimento");
    expect(hasGuideWords(guide, "es")).toBe(false);
  });

  it("keeps the text when the download fails and tries again", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const en = vi.fn(() => pack("Offside")).mockRejectedValueOnce(new Error("offline"));
    const guide = page("test-offline", en);
    await loadGuideWords(guide, "en");
    expect(title(guide, "en")).toBe("Impedimento");
    // A page that waited for these words does not wait for ever.
    await loadGuideWords(guide, "en");
    expect(en).toHaveBeenCalledOnce();
    await loadGuideWords(guide, "en", true);
    expect(title(guide, "en")).toBe("Offside");
  });

  it("counts paragraphs and pairs questions", () => {
    const words = {
      "a.1": "um",
      "a.2": "dois",
      "a.4": "solto",
      "faq.1.q": "Vale?",
      "faq.1.a": "Vale.",
    };
    expect(numbered(words, "a")).toEqual(["um", "dois"]);
    expect(numbered(words, "b")).toEqual([]);
    expect(guideQuestions(words, "faq")).toEqual([{ q: "Vale?", a: "Vale." }]);
  });

  it("puts strong words and links inside the sentence", () => {
    const html = renderToStaticMarkup(
      createElement(GuideText, null, "Leia **bem** as [leis](https://www.theifab.com/) hoje."),
    );
    expect(html).toBe(
      'Leia <strong>bem</strong> as <a href="https://www.theifab.com/" target="_blank" rel="noreferrer">leis</a> hoje.',
    );
  });

  it("draws a table from its cells", () => {
    const words = {
      "t.caption": "Notas",
      "t.head.1": "Critério",
      "t.head.2": "Nota",
      "t.1.1": "Idade",
      "t.1.2": "5",
      "t.2.1": "Custo",
      "t.2.2": "3",
    };
    const html = renderToStaticMarkup(createElement(GuideTable, { words, of: "t" }));
    expect(html.replace(/<[^>]*>/g, "|").replace(/\|+/g, "|")).toBe(
      "|Notas|Critério|Nota|Idade|5|Custo|3|",
    );
  });

  it("knows a search engine from a reader", () => {
    const bots = [
      "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
      "Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)",
    ];
    const readers = [
      "Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36",
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1",
    ];
    expect(bots.filter((agent) => !isCrawler(agent))).toEqual([]);
    expect(readers.filter(isCrawler)).toEqual([]);
  });
});
