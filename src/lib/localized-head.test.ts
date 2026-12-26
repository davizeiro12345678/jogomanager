import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  HeadContent,
  RouterProvider,
} from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";
import { localizedHead, type Head } from "./localized-head";
import { LOCALIZED_PAGES, type LocalizedPage } from "./localized-pages";
import {
  articleLd,
  breadcrumbLd,
  canonical,
  gameLd,
  HOME_KEYWORDS,
  seoMeta,
  SITE_URL,
  websiteLd,
} from "./seo";

vi.mock("./localized-metadata", () => ({
  LOCALIZED_HOME_NAME: { en: "Home", es: "Inicio" },
  LOCALIZED_METADATA: {
    en: {
      "/": {
        title: "English home",
        description: "English home description",
        ogTitle: "English card",
        trail: [],
        keywords: ["football manager game"],
      },
      "/guia-de-scouting": {
        title: "English scouting",
        description: "English scouting description",
        headline: "English scouting headline",
        trail: [
          { name: "Guides", path: "/guias" },
          { name: "Scouting", path: "/guia-de-scouting" },
        ],
        keywords: ["football scouting"],
      },
      "/perguntas-frequentes": {
        title: "English questions",
        description: "English questions description",
        trail: [{ name: "Questions", path: "/perguntas-frequentes" }],
        keywords: [],
      },
    },
    es: {
      "/guia-de-scouting": {
        title: "Ojeo",
        description: "Descripción de ojeo",
        headline: "Titular de ojeo",
        trail: [
          { name: "Guías", path: "/guias" },
          { name: "Ojeo", path: "/guia-de-scouting" },
        ],
        keywords: [],
      },
    },
  },
}));

const page = (path: string, language: "en" | "es", address: string): LocalizedPage => ({
  path,
  language,
  address,
  updated: "2026-12-20",
});
// There is no Spanish list of guides here, so its crumb has to fall back.
const pages = [
  page("/", "en", "/en"),
  page("/guias", "en", "/en/guides"),
  page("/guia-de-scouting", "en", "/en/scouting"),
  page("/guia-de-scouting", "es", "/es/ojeo"),
  page("/perguntas-frequentes", "en", "/en/faq"),
  page("/regras", "en", "/en/laws"),
];

const SCOUTING = "/guia-de-scouting";
const scouting = (): Head => ({
  meta: seoMeta({
    title: "Guia",
    description: "Descrição do guia",
    path: SCOUTING,
    type: "article",
  }),
  links: canonical(SCOUTING),
  scripts: [
    articleLd({ headline: "Guia", description: "Descrição do guia", path: SCOUTING }),
    breadcrumbLd([
      { name: "Início", path: "/" },
      { name: "Guias", path: "/guias" },
      { name: "Scouting", path: SCOUTING },
    ]),
  ],
});
const home = (): Head => ({
  meta: [
    ...seoMeta({ title: "Início", description: "Descrição", path: "/", keywords: HOME_KEYWORDS }),
    { name: "google-site-verification", content: "token" },
  ],
  links: [
    ...canonical("/"),
    { rel: "preload", as: "image", imageSrcSet: "mobile.avif", media: "(max-width: 640px)" },
    { rel: "preload", as: "image", imageSrcSet: "desktop.avif", media: "(min-width: 641px)" },
  ],
  scripts: [websiteLd(), gameLd()],
});

const tag = (head: Head, name: string) =>
  head.meta.find((entry) => entry["name"] === name || entry["property"] === name)?.["content"];
const title = (head: Head) => head.meta.find((entry) => entry["title"])?.["title"];
const canonicals = (head: Head) =>
  head.links.filter(({ rel }) => rel === "canonical").map(({ href }) => href);
const alternates = (head: Head) =>
  head.links
    .filter(({ rel }) => rel === "alternate")
    .map(({ hrefLang, href }) => `${hrefLang} ${href}`);
const data = (head: Head) => head.scripts.map(({ children }) => JSON.parse(children));

const GROUP = [
  `pt-BR ${SITE_URL}/guia-de-scouting`,
  `en ${SITE_URL}/en/scouting`,
  `es ${SITE_URL}/es/ojeo`,
  `x-default ${SITE_URL}/guia-de-scouting`,
];

describe("head of a page without translations", () => {
  it("hands back the very same head without looking at the address", () => {
    // Reading the address outside a request throws, so passing none proves it is not read.
    const head = scouting();
    expect(localizedHead(SCOUTING, head, { pages: [] })).toBe(head);
    expect(localizedHead("/sobre", head, { pages })).toBe(head);
  });
});

describe("head of the Portuguese address", () => {
  it("points to the translations and keeps everything else", async () => {
    const before = scouting();
    const head = await localizedHead(SCOUTING, before, { pages, address: SCOUTING });
    expect(alternates(head)).toEqual(GROUP);
    expect(head.meta.slice(0, before.meta.length)).toEqual(before.meta);
    expect(tag(head, "og:locale")).toBe("pt_BR");
    expect(canonicals(head)).toEqual([`${SITE_URL}/guia-de-scouting`]);
    expect(head.scripts).toBe(before.scripts);
  });

  it("stays in Portuguese when the language of the bar has no version of the page", async () => {
    const onlySpanish = pages.filter(({ address }) => address !== "/en/scouting");
    const head = await localizedHead(SCOUTING, scouting(), {
      pages: onlySpanish,
      address: "/en/guides",
    });
    expect(title(head)).toBe("Guia");
    expect(canonicals(head)).toEqual([`${SITE_URL}/guia-de-scouting`]);
  });
});

describe("head of a prefixed address", () => {
  it("speaks one language from the title to the structured data", async () => {
    const head = await localizedHead(SCOUTING, scouting(), { pages, address: "/en/scouting" });
    expect(title(head)).toBe("English scouting");
    expect(tag(head, "description")).toBe("English scouting description");
    expect(tag(head, "keywords")).toBe("football scouting");
    expect(tag(head, "og:title")).toBe("English scouting");
    expect(tag(head, "og:type")).toBe("article");
    expect(tag(head, "og:locale")).toBe("en_GB");
    expect(tag(head, "og:url")).toBe(`${SITE_URL}/en/scouting`);
    expect(canonicals(head)).toEqual([`${SITE_URL}/en/scouting`]);
    const [article, crumbs] = data(head);
    expect(article).toMatchObject({
      "@type": "Article",
      headline: "English scouting headline",
      inLanguage: "en",
      url: `${SITE_URL}/en/scouting`,
      dateModified: "2026-12-20",
    });
    expect(crumbs.itemListElement.map((item: { name: string; item: string }) => item)).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/en` },
      { "@type": "ListItem", position: 2, name: "Guides", item: `${SITE_URL}/en/guides` },
      { "@type": "ListItem", position: 3, name: "Scouting", item: `${SITE_URL}/en/scouting` },
    ]);
    expect(JSON.stringify(head)).not.toMatch(/Guia|Descrição|Início|escudo/);
  });

  it("uses the Portuguese address in the trail when a step has no translation", async () => {
    const head = await localizedHead(SCOUTING, scouting(), { pages, address: "/es/ojeo/" });
    expect(tag(head, "og:locale")).toBe("es_ES");
    const crumbs = data(head).find((entry) => entry["@type"] === "BreadcrumbList");
    expect(crumbs.itemListElement.map((item: { item: string }) => item.item)).toEqual([
      `${SITE_URL}/`,
      `${SITE_URL}/guias`,
      `${SITE_URL}/es/ojeo`,
    ]);
  });

  it("lists the same group on every version, so each link is returned", async () => {
    for (const address of [SCOUTING, "/en/scouting", "/es/ojeo"]) {
      const head = await localizedHead(SCOUTING, scouting(), { pages, address });
      expect(alternates(head)).toEqual(GROUP);
    }
  });

  it("follows the language of the previous page while the bar still shows it", async () => {
    const head = await localizedHead(SCOUTING, scouting(), { pages, address: "/en/guides" });
    expect(canonicals(head)).toEqual([`${SITE_URL}/en/scouting`]);
  });

  it("keeps the verification and the image preloads of the home page", async () => {
    const before = home();
    const head = await localizedHead("/", before, { pages, address: "/en" });
    expect(tag(head, "google-site-verification")).toBe("token");
    expect(head.links.filter(({ rel }) => rel === "preload")).toEqual(before.links.slice(1));
    expect(tag(head, "og:title")).toBe("English card");
    expect(tag(head, "og:description")).toBe("English home description");
    const [site, game] = data(head);
    // One site and one game in every language: only the page and the words change.
    const [siteBefore, gameBefore] = data(before);
    expect(site["@graph"][0]).toEqual({
      ...siteBefore["@graph"][0],
      description: "English home description",
      inLanguage: "en",
    });
    expect(game).toEqual({
      ...gameBefore,
      description: "English home description",
      inLanguage: "en",
      url: `${SITE_URL}/en`,
      keywords: "football manager game",
    });
  });

  it("leaves the Portuguese questions out of a translated page", async () => {
    const path = "/perguntas-frequentes";
    const faq = {
      type: "application/ld+json",
      children: JSON.stringify({ "@type": "FAQPage", mainEntity: [{ name: "É grátis?" }] }),
    };
    const before = { ...scouting(), scripts: [faq] };
    const translated = await localizedHead(path, before, { pages, address: "/en/faq" });
    expect(data(translated).map((entry) => entry["@type"])).toEqual(["BreadcrumbList"]);
    expect(tag(translated, "og:type")).toBe("website");
    const portuguese = await localizedHead(path, before, { pages, address: path });
    expect(portuguese.scripts).toEqual([faq]);
  });

  it("refuses a listed page without metadata instead of publishing Portuguese", async () => {
    await expect(
      localizedHead("/regras", scouting(), { pages, address: "/en/laws" }),
    ).rejects.toThrow("/en/laws is listed in localized-pages.ts without metadata");
  });

  it("finds real metadata for every published address", async () => {
    // The router logs an error of head() and serves the page with the default
    // Portuguese head, so this gap has to be caught before publication.
    const { LOCALIZED_METADATA } =
      await vi.importActual<typeof import("./localized-metadata")>("./localized-metadata");
    const missing = LOCALIZED_PAGES.filter(
      ({ language, path }) => !LOCALIZED_METADATA[language][path],
    );
    expect(missing).toEqual([]);
  });
});

it("reaches the document with one social locale per language", async () => {
  // The router drops a second tag with the same name, which would hide a language.
  const routeTree = createRootRoute({
    head: () => localizedHead(SCOUTING, scouting(), { pages, address: SCOUTING }),
    component: HeadContent,
  });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/"] }),
    isServer: true,
  });
  await router.load();
  const html = renderToStaticMarkup(createElement(RouterProvider, { router }));
  const locales = [...html.matchAll(/property="og:locale:alternate" content="([^"]+)"/g)];
  expect(locales.map((match) => match[1])).toEqual(["en_GB", "es_ES"]);
  expect(html.match(/rel="alternate"/g)).toHaveLength(4);
});
