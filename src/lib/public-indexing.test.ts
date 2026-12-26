import { describe, expect, it } from "vitest";

import { Route as SitemapRoute } from "../routes/sitemap[.]xml";
import { PUBLIC_PAGE_REDIRECTS } from "./public-page-redirects";
import { PUBLIC_SEARCH_PAGES, responseIndexingPolicy } from "./public-indexing";
import type { LocalizedPage } from "./localized-pages";
import { PUBLIC_PAGE_INVENTORY } from "./public-page-inventory";
import { canonical, SITE_URL } from "./seo";
import { sitemapXml } from "./sitemap-xml";

const HTML = "text/html; charset=utf-8";
const TRANSLATED: readonly LocalizedPage[] = [
  { path: "/guias", language: "en", address: "/en/guides", updated: "2026-12-20" },
  { path: "/guias", language: "es", address: "/es/guias", updated: "2026-12-21" },
];

/** The `<url>` blocks of a sitemap, keyed by address. */
function sitemapEntries(xml: string) {
  return new Map(
    [...xml.matchAll(/<url>[\s\S]*?<\/url>/g)].map(([block]) => [
      block.match(/<loc>([^<]*)<\/loc>/)![1]!.replace(SITE_URL, ""),
      {
        lastmod: block.match(/<lastmod>([^<]*)<\/lastmod>/)?.[1],
        changefreq: block.match(/<changefreq>([^<]*)<\/changefreq>/)?.[1],
        priority: block.match(/<priority>([^<]*)<\/priority>/)?.[1],
        alternates: [
          ...block.matchAll(/<xhtml:link rel="alternate" hreflang="([^"]*)" href="([^"]*)"\/>/g),
        ].map((match) => [match[1], match[2]]),
      },
    ]),
  );
}

describe("central public indexing policy", () => {
  it("leaves only the explicit public pages free of an X-Robots-Tag", () => {
    expect(new Set(PUBLIC_SEARCH_PAGES)).toHaveLength(PUBLIC_SEARCH_PAGES.length);
    for (const path of PUBLIC_SEARCH_PAGES) {
      expect(responseIndexingPolicy(path, HTML)).toBeNull();
    }
  });

  it("keeps the real sitemap response aligned with the public inventory", async () => {
    const handlers = SitemapRoute.options.server?.handlers;
    if (!handlers || typeof handlers === "function" || !handlers.GET) {
      throw new Error("Sitemap GET handler is missing.");
    }
    const response = await handlers.GET({
      request: new Request("https://preview.example/sitemap.xml"),
    } as never);
    expect(response).toBeInstanceOf(Response);
    if (!(response instanceof Response)) throw new Error("Sitemap did not return a Response.");
    const xml = await response.text();
    const sitemapPaths = [...xml.matchAll(/<loc>https:\/\/jogomanager\.com([^<]*)<\/loc>/g)].map(
      (match) => match[1]!,
    );
    expect(sitemapPaths).toEqual(PUBLIC_PAGE_INVENTORY.map(({ path }) => path));
    expect(sitemapPaths).toHaveLength(34);
    for (const path of sitemapPaths) {
      expect(responseIndexingPolicy(path, HTML), `${path} is listed in sitemap`).toBeNull();
    }
  });

  it("keeps canonical paths slash-free while accepting a trailing-slash request", () => {
    for (const { path } of PUBLIC_PAGE_INVENTORY) {
      expect(path === "/" || !path.endsWith("/")).toBe(true);
      expect(canonical(path)[0]?.href).toBe(`${SITE_URL}${path}`);
      const slashVariant = path === "/" ? path : `${path}/`;
      expect(responseIndexingPolicy(slashVariant, HTML), `${slashVariant} is canonical`).toBeNull();
    }
  });

  it("keeps retired aliases, previews and private surfaces out of the indexable set", () => {
    for (const source of Object.keys(PUBLIC_PAGE_REDIRECTS)) {
      expect(PUBLIC_SEARCH_PAGES).not.toContain(source);
      expect(responseIndexingPolicy(source, HTML)).toMatch(/^noindex,/);
      expect(responseIndexingPolicy(`${source}/`, HTML)).toMatch(/^noindex,/);
    }
    for (const path of [
      "/api",
      "/api/health",
      "/_serverFn/private",
      "/lovable/email/auth/preview",
      "/.lovable/oauth/consent",
      "/auth",
      "/auth/callback",
      "/cadastro",
      "/cadastro/etapa-2",
      "/checkout",
      "/checkout/return",
      "/mcp",
      "/mcp/tools",
      "/compras",
      "/editor",
      "/carreira",
    ]) {
      expect(responseIndexingPolicy(path, HTML), `${path} must stay private`).toMatch(/^noindex,/);
    }
    for (const path of [
      "/api",
      "/api/health",
      "/_serverFn/private",
      "/lovable/email/auth/preview",
      "/.lovable/oauth/consent",
      "/auth",
      "/auth/callback",
      "/cadastro",
      "/cadastro/etapa-2",
      "/checkout",
      "/checkout/return",
      "/mcp",
      "/mcp/tools",
    ]) {
      expect(responseIndexingPolicy(path, HTML), `${path} must be nofollow`).toBe(
        "noindex, nofollow",
      );
    }
  });

  it("treats application/xhtml+xml identically to text/html", () => {
    const XHTML = "application/xhtml+xml; charset=utf-8";
    expect(responseIndexingPolicy("/guias", XHTML)).toBeNull();
    expect(responseIndexingPolicy("/carreira", XHTML)).toBe("noindex, follow");
    expect(responseIndexingPolicy("/auth/callback", XHTML)).toBe("noindex, nofollow");
    expect(responseIndexingPolicy("/checkout", XHTML)).toBe("noindex, nofollow");
    expect(responseIndexingPolicy("/mcp/tools", XHTML)).toBe("noindex, nofollow");
  });

  it("sets noindex for personal career, creation, purchase, match, social and editor screens", () => {
    for (const path of [
      "/carreira",
      "/new",
      "/jogador",
      "/jogador/novo",
      "/jogador/painel",
      "/clube/novo",
      "/loja",
      "/compras",
      "/checkout/return",
      "/match",
      "/pre-jogo",
      "/partida-rapida",
      "/chat",
      "/multiplayer",
      "/editor",
      "/visual",
    ]) {
      expect(responseIndexingPolicy(path, HTML)).toMatch(/^noindex,/);
    }
  });

  it("keeps every unlisted prefixed address out of the index and of the sitemap", () => {
    const addresses = ["/en", "/es", "/en/guides", "/es/guias", "/en/guias", "/en/tabelas/mls"];
    for (const address of addresses) {
      expect(PUBLIC_SEARCH_PAGES).not.toContain(address);
      expect(responseIndexingPolicy(address, HTML), address).toBe("noindex, follow");
      expect(responseIndexingPolicy(`${address}/`, HTML), address).toBe("noindex, follow");
    }
    const xml = sitemapXml(SITE_URL);
    expect(xml).not.toMatch(/jogomanager\.com\/(?:en|es)(?:\/|<)/);
    // Until a page is translated the file keeps the plain format it has today.
    expect(xml).not.toContain("xhtml");
  });

  it("indexes a listed address and nothing around it", () => {
    for (const { address } of TRANSLATED) {
      expect(responseIndexingPolicy(address, HTML, TRANSLATED)).toBeNull();
      expect(responseIndexingPolicy(`${address}/`, HTML, TRANSLATED)).toBeNull();
    }
    for (const address of ["/en", "/es", "/en/guias", "/en/guides/extra", "/es/guides"])
      expect(responseIndexingPolicy(address, HTML, TRANSLATED), address).toBe("noindex, follow");
  });
});

describe("sitemap entries", () => {
  it("publishes the date of the inventory right after the address, and none for the tables", () => {
    const xml = sitemapXml(SITE_URL);
    const entries = sitemapEntries(xml);
    expect(entries.size).toBe(34);
    for (const page of PUBLIC_PAGE_INVENTORY) {
      const updated = "updated" in page ? page.updated : undefined;
      expect(entries.get(page.path)?.lastmod, page.path).toBe(updated);
      if (updated)
        expect(xml).toContain(`<loc>${SITE_URL}${page.path}</loc>\n    <lastmod>${updated}<`);
    }
    expect(entries.get("/tabelas")?.lastmod).toBeUndefined();
    expect(entries.get("/tabelas/mls")?.lastmod).toBeUndefined();
  });

  it("lists every version of a translated page with the same reciprocal group", () => {
    const xml = sitemapXml(SITE_URL, PUBLIC_PAGE_INVENTORY, TRANSLATED);
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    const entries = sitemapEntries(xml);
    expect(entries.size).toBe(36);
    const group = [
      ["pt-BR", `${SITE_URL}/guias`],
      ["en", `${SITE_URL}/en/guides`],
      ["es", `${SITE_URL}/es/guias`],
      ["x-default", `${SITE_URL}/guias`],
    ];
    const portuguese = entries.get("/guias")!;
    for (const address of ["/guias", "/en/guides", "/es/guias"]) {
      const entry = entries.get(address)!;
      expect(entry.alternates, address).toEqual(group);
      expect([entry.changefreq, entry.priority]).toEqual(["weekly", "0.8"]);
      // Reciprocal: every address of the group is an entry of the same file.
      for (const [, href] of entry.alternates)
        expect(entries.has(href!.replace(SITE_URL, "")), href).toBe(true);
    }
    expect(entries.get("/en/guides")!.lastmod).toBe("2026-12-20");
    expect(entries.get("/es/guias")!.lastmod).toBe("2026-12-21");
    expect(portuguese.lastmod).not.toBe("2026-12-20");
    for (const [address, entry] of entries)
      if (!group.some(([, href]) => href === `${SITE_URL}${address}`))
        expect(entry.alternates, address).toEqual([]);
  });

  it("offers only the languages a page really has", () => {
    const xml = sitemapXml(SITE_URL, PUBLIC_PAGE_INVENTORY, TRANSLATED.slice(0, 1));
    const entries = sitemapEntries(xml);
    expect(entries.size).toBe(35);
    expect(entries.get("/en/guides")!.alternates.map(([language]) => language)).toEqual([
      "pt-BR",
      "en",
      "x-default",
    ]);
  });
});
