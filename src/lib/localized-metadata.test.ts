import { describe, expect, it } from "vitest";
import { LOCALIZED_HOME_NAME, LOCALIZED_METADATA } from "./localized-metadata";
import { PUBLIC_PAGE_INVENTORY } from "./public-page-inventory";

const paths: string[] = PUBLIC_PAGE_INVENTORY.map(({ path }) => path);
const routeSources = import.meta.glob<string>("../routes/*.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
});

const routeFile = (path: string) => {
  if (path === "/") return "index";
  if (path === "/tabelas") return "tabelas.index";
  return path.startsWith("/tabelas/") ? "tabelas.$slug" : path.slice(1);
};

function publishesArticle(path: string) {
  const source = routeSources[`../routes/${routeFile(path)}.tsx`];
  if (!source) throw new Error(`No route file for ${path}`);
  return source.includes("articleLd(");
}

// Names of competitions keep the spelling of their country.
const PROPER_NAMES = /Brasileirão/g;
const PORTUGUESE_LETTERS = /[ãõçâêôà]/i;
const PORTUGUESE_WORDS =
  /\b(jogos?|você|vocês|não|uma|com|futebol|grátis|táticas?|treinador|elenco|escalação|partida 3D|partidas 3D|seu|sua)(?![\p{L}])/iu;

/** The product name aside, the capitalised name belongs to another company. */
const OTHER_TRADEMARK = /(?<!Pro )Football Manager/;

describe.each(["en", "es"] as const)("titles and descriptions in %s", (language) => {
  const pages = Object.entries(LOCALIZED_METADATA[language]);

  it("covers every public page and nothing else", () => {
    expect(pages.map(([path]) => path).sort()).toEqual([...paths].sort());
  });

  it("never repeats a title or a description", () => {
    expect(new Set(pages.map(([, { title }]) => title)).size).toBe(pages.length);
    expect(new Set(pages.map(([, { description }]) => description)).size).toBe(pages.length);
  });

  it.each(pages)("%s fits a search result", (_, { title, description }) => {
    expect(title.length).toBeGreaterThan(0);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(description.length).toBeGreaterThanOrEqual(70);
    expect(description.length).toBeLessThanOrEqual(155);
  });

  it.each(pages)("%s has no Portuguese and no other company's name", (_, page) => {
    const words = [
      LOCALIZED_HOME_NAME[language],
      page.title,
      page.description,
      page.ogTitle ?? "",
      page.ogDescription ?? "",
      page.headline ?? "",
      ...page.trail.map(({ name }) => name),
      ...page.keywords,
    ]
      .join("\n")
      .replace(PROPER_NAMES, "");
    expect(words).not.toMatch(PORTUGUESE_LETTERS);
    expect(words).not.toMatch(PORTUGUESE_WORDS);
    expect(words).not.toMatch(OTHER_TRADEMARK);
  });

  it.each(pages)("%s has a trail that ends in itself", (path, { trail }) => {
    // The trail starts after the home page, so the home page has none.
    if (path === "/") return expect(trail).toEqual([]);
    expect(trail.at(-1)?.path).toBe(path);
    for (const step of trail) {
      expect(paths).toContain(step.path);
      expect(step.name.trim()).not.toBe("");
    }
  });

  it.each(pages)("%s lists each search term once", (_, { keywords }) => {
    expect(keywords.length).toBeGreaterThan(0);
    expect(keywords.every((term) => term.trim() !== "")).toBe(true);
    expect(new Set(keywords.map((term) => term.toLowerCase())).size).toBe(keywords.length);
  });

  it.each(pages)("%s has a headline only if the page is an article", (path, { headline }) => {
    expect(Boolean(headline?.trim())).toBe(publishesArticle(path));
  });
});
