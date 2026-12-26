import { describe, expect, it } from "vitest";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

import { addressRewrite, type LocalizedPage } from "./localized-pages";

const PAGES: readonly LocalizedPage[] = [
  { path: "/", language: "en", address: "/en", updated: "2026-12-20" },
  { path: "/guias", language: "en", address: "/en/guides", updated: "2026-12-20" },
  { path: "/regras", language: "en", address: "/en/rules", updated: "2026-12-20" },
  { path: "/guias", language: "es", address: "/es/guias", updated: "2026-12-21" },
];

function routerAt(address: string, pages: readonly LocalizedPage[] = PAGES) {
  const root = createRootRoute();
  const child = (path: string) => createRoute({ getParentRoute: () => root, path });
  const rewrite = addressRewrite(() => new URL(address, "https://jogomanager.com").pathname, pages);
  return createRouter({
    routeTree: root.addChildren(["/", "/guias", "/regras", "/tabelas"].map(child)),
    history: createMemoryHistory({ initialEntries: [address] }),
    isServer: true,
    ...(rewrite ? { rewrite } : {}),
  });
}

async function visit(address: string, pages?: readonly LocalizedPage[]) {
  const router = routerAt(address, pages);
  await router.load();
  const result = router._serverResult;
  return {
    router,
    link: (to: string, options = {}) => router.buildLocation({ to, ...options }).publicHref,
    location: router.latestLocation,
    matches: router.stores.matches.get().map(({ routeId }) => routeId as string),
    notFound: router.stores.matches.get().some((match) => match._notFound),
    redirect: result?.type === "redirect" ? result.redirect.headers.get("Location") : null,
    status: result?.type === "render" ? result.status : null,
  };
}

describe("prefixed addresses on the installed router", () => {
  it.each([
    ["/en", "/"],
    ["/en/guides", "/guias"],
    ["/en/rules", "/regras"],
    ["/es/guias", "/guias"],
  ])("opens the Portuguese route of %s and keeps the address", async (address, path) => {
    const page = await visit(address);
    expect(page.location.pathname).toBe(path);
    expect(page.location.publicHref).toBe(address);
    expect(page.matches.at(-1)).toBe(path);
    expect(page.status).toBe(200);
    expect(page.redirect).toBeNull();
  });

  it("links inside a language and falls back to Portuguese for pages without it", async () => {
    const english = await visit("/en/guides");
    expect(english.link("/")).toBe("/en");
    expect(english.link("/regras")).toBe("/en/rules");
    expect(english.link("/tabelas")).toBe("/tabelas");
    const spanish = await visit("/es/guias");
    expect(spanish.link("/guias")).toBe("/es/guias");
    expect(spanish.link("/")).toBe("/");
    expect(spanish.link("/regras")).toBe("/regras");
  });

  it("never adds a prefix on a Portuguese address", async () => {
    for (const address of ["/", "/guias", "/tabelas"]) {
      const page = await visit(address);
      expect(page.status).toBe(200);
      expect(page.location.publicHref).toBe(address);
      for (const to of ["/", "/guias", "/regras", "/tabelas"]) expect(page.link(to)).toBe(to);
    }
  });

  it("preserves the query and the anchor both ways", async () => {
    const page = await visit("/en/guides?utm=x#banco");
    expect(page.location.pathname).toBe("/guias");
    expect(page.location.search).toEqual({ utm: "x" });
    expect(page.location.hash).toBe("banco");
    expect(page.redirect).toBeNull();
    expect(page.link("/regras", { search: { a: 1 }, hash: "var" })).toBe("/en/rules?a=1#var");
  });

  it("sends a trailing slash to the one canonical address", async () => {
    expect((await visit("/en/guides/")).redirect).toBe("/en/guides");
    expect((await visit("/en/")).redirect).toBe("/en");
    expect((await visit("/en/guides/?utm=x")).redirect).toBe("/en/guides?utm=x");
    expect((await visit("/guias/")).redirect).toBe("/guias");
  });

  it.each<[string, readonly LocalizedPage[]]>([
    ["a list without them", PAGES],
    ["the empty list of today", []],
  ])("does not find unlisted addresses with %s", async (_name, pages) => {
    const unlisted = ["/en/guias", "/en/regras", "/es/regras", "/en/guides/extra", "/en/tabelas"];
    if (pages.length === 0) unlisted.push("/en", "/es", "/en/guides", "/es/guias");
    for (const address of unlisted) {
      const page = await visit(address, pages);
      expect(page.status, address).toBe(404);
      expect(page.notFound, address).toBe(true);
      expect(page.redirect, address).toBeNull();
      expect(page.matches, address).toEqual(["__root__"]);
      expect(page.router.getMatchedRoutes(page.location.pathname)[2], address).toBeUndefined();
      expect(page.link("/guias"), address).toBe("/guias");
    }
  });
});
