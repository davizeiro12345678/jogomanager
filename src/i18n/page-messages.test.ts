import { isValidElement, type ReactNode } from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { appConsentMessages } from "./app-consent-messages";
import { emailLanguage, emailMessages } from "./email-messages";
import { gamePartMessages } from "./game-part-messages";
import { pageMessages, type PageMessages } from "./page-messages";
import { publicPartMessages } from "./public-part-messages";
import { richText } from "./rich-text";
import { sceneFallbackMessages } from "./scene-fallback-messages";
import { uiPartMessages } from "./ui-part-messages";

vi.mock("@/lib/silent-errors", () => ({ reportSilent: vi.fn() }));

const files = import.meta.glob<Record<string, unknown>>(
  ["./pages/*.ts", "!./pages/*.{en,es}.ts", "!./pages/server.ts"],
  { eager: true },
);
const translated = import.meta.glob<{ default: unknown }>("./pages/*.{en,es}.ts", { eager: true });

const isCatalogue = (value: unknown): value is PageMessages<unknown> =>
  typeof value === "object" && value !== null && "id" in value && "load" in value;

/** The legal pages say "this is a translation" only where there is one. */
const EMPTY_IN_PORTUGUESE = /^(privacy|terms)\.(translation|original|back)$/;

/** Every text with its path, so two languages can be laid side by side. */
function texts(words: unknown, path: string, found = new Map<string, string>()) {
  if (typeof words === "string") found.set(path, words);
  else if (Array.isArray(words)) words.forEach((item, i) => texts(item, `${path}[${i}]`, found));
  else if (typeof words === "object" && words !== null)
    for (const [key, item] of Object.entries(words)) texts(item, `${path}.${key}`, found);
  return found;
}
const marks = (text: string) => (text.match(/\{\w+\}|<\/?\w+>/g) ?? []).sort();

function expectSameShape(id: string, pt: unknown, other: unknown) {
  const portuguese = texts(pt, id);
  const translation = texts(other, id);
  expect([...translation.keys()].sort()).toEqual([...portuguese.keys()].sort());
  for (const [path, text] of translation) {
    const original = portuguese.get(path)!;
    expect(text.trim(), path).not.toBe("");
    if (EMPTY_IN_PORTUGUESE.test(path)) expect(original, path).toBe("");
    else {
      expect(original.trim(), path).not.toBe("");
      expect(marks(text), path).toEqual(marks(original));
    }
  }
}

describe("public page catalogues", () => {
  const catalogues = Object.values(files).flatMap((module) =>
    Object.values(module).filter(isCatalogue),
  );

  it("finds every page, each with its own name", () => {
    expect(catalogues.length).toBeGreaterThanOrEqual(13);
    expect(new Set(catalogues.map(({ id }) => id)).size).toBe(catalogues.length);
    // The server registers the translations by file name: name and id must agree.
    for (const { id } of catalogues) {
      expect(Object.keys(files)).toContain(`./pages/${id}.ts`);
      for (const language of ["en", "es"])
        expect(Object.keys(translated)).toContain(`./pages/${id}.${language}.ts`);
    }
    expect(Object.keys(translated)).toHaveLength(catalogues.length * 2);
  });

  for (const catalogue of catalogues)
    it.each(["en", "es"] as const)(
      `${catalogue.id} says the same things in Portuguese and in %s`,
      async (language) => {
        const { default: words } = await catalogue.load[language]();
        expect(words).toBe(translated[`./pages/${catalogue.id}.${language}.ts`]!.default);
        expectSameShape(catalogue.id, catalogue.pt, words);
      },
    );
});

describe("small catalogues", () => {
  it.each([
    ["parts of the game", gamePartMessages],
    ["interface parts", uiPartMessages],
    ["scene that did not open", sceneFallbackMessages],
    ["public parts", publicPartMessages],
    ["application consent", appConsentMessages],
    ["e-mails", emailMessages],
  ] as const)("%s have the same words in the three languages", (name, messages) => {
    expectSameShape(name, messages("pt-BR"), messages("en"));
    expectSameShape(name, messages("pt-BR"), messages("es"));
    expect(messages("fr")).toBe(messages("en"));
  });

  it("keeps e-mails in Portuguese until somebody knows the reader's language", () => {
    expect(emailMessages()).toBe(emailMessages("pt-BR"));
    expect(emailLanguage("pt-BR")).toBe("pt-BR");
  });
});

describe("words of a page", () => {
  const load = { en: async () => ({ default: "hello" }), es: async () => ({ default: "hola" }) };

  it("answers Portuguese at once and fetches the others only once", async () => {
    const en = vi.fn(load.en);
    const page = { id: "test-once", pt: "olá", load: { ...load, en } };
    expect(pageMessages(page, "pt-BR")).toBe("olá");
    expect(en).not.toHaveBeenCalled();
    const first = pageMessages(page, "en");
    expect(pageMessages(page, "ar")).toBe(first);
    await expect(first).resolves.toBe("hello");
    expect(pageMessages(page, "en")).toBe("hello");
    expect(en).toHaveBeenCalledOnce();
  });

  it("reads Portuguese when the translation does not arrive", async () => {
    const page = {
      id: "test-offline",
      pt: "olá",
      load: { ...load, es: () => Promise.reject(new Error("offline")) },
    };
    await expect(pageMessages(page, "es")).resolves.toBe("olá");
  });
});

describe("the page that opens the visit", () => {
  afterEach(() => vi.unstubAllGlobals());
  const words = (id: string) => {
    const en = vi.fn(async () => ({ default: "hello" }));
    return { en, page: { id, pt: "olá", load: { en, es: en } } };
  };

  it("knows its words before the browser takes over, and asks for nothing in Portuguese", async () => {
    vi.resetModules();
    const { definePage, pageMessages: read } = await import("./page-messages");
    const { openingPage } = await import("./opening-page");
    const dataset: Record<string, string> = {};
    vi.stubGlobal("document", { documentElement: { dataset } });

    const portuguese = words("opening-pt");
    definePage(portuguese.page);
    expect(portuguese.en).not.toHaveBeenCalled();

    dataset["uiLang"] = "ar";
    const { en, page } = words("opening-ar");
    definePage(page);
    expect(en).toHaveBeenCalledOnce();
    await openingPage();
    expect(read(page, "ar")).toBe("hello");

    // Later pages ask when they are shown, in the language chosen by then.
    const later = words("opening-later");
    definePage(later.page);
    expect(later.en).not.toHaveBeenCalled();
  });
});

describe("parts that come in files of their own", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("are waited for, together with the words they bring", async () => {
    vi.resetModules();
    const { definePage, pageMessages: read } = await import("./page-messages");
    const { expectPart, openingPage } = await import("./opening-page");
    vi.stubGlobal("document", { documentElement: { dataset: { uiLang: "en" } } });
    const page = {
      id: "opening-part",
      pt: "rodapé",
      load: { en: async () => ({ default: "footer" }), es: async () => ({ default: "pie" }) },
    };
    expectPart(async () => {
      await Promise.resolve();
      definePage(page);
    });
    await openingPage();
    expect(read(page, "en")).toBe("footer");
  });
});

describe("richText", () => {
  const html = (node: ReactNode) => renderToStaticMarkup(createElement("p", null, node));

  it("puts links where each language wants them and keeps line breaks", () => {
    const link = (words: string) => createElement("a", { href: "/guias" }, words);
    expect(html(richText("Read the <a>guides</a>.\nThen play.", { a: link }))).toBe(
      '<p>Read the <a href="/guias">guides</a>.<br/>Then play.</p>',
    );
    expect(html(richText("Plain & simple"))).toBe("<p>Plain &amp; simple</p>");
  });

  it("shows the words of a tag nobody handles, never as HTML", () => {
    expect(html(richText("<script>alert(1)</script> <b>ok</b>"))).toBe("<p>alert(1) ok</p>");
    expect(isValidElement(richText("x"))).toBe(false);
  });
});
