import { describe, expect, it, vi } from "vitest";

import type { LocalizedPage } from "./localized-pages";

const list = vi.hoisted(() => ({
  pages: [
    { path: "/guias", language: "en", address: "/en/guides", updated: "2026-12-20" },
  ] as readonly LocalizedPage[],
}));

// The real list is empty, so stand in for the day the first page is published.
vi.mock("./localized-pages", async (importOriginal) => {
  const real = await importOriginal<typeof import("./localized-pages")>();
  return {
    ...real,
    LOCALIZED_PAGES: list.pages,
    internalPath: (pathname: string) => real.internalPath(pathname, list.pages),
  };
});

import { PUBLIC_SEARCH_PAGES } from "./public-indexing";
import { createCspNonce, secureResponse } from "./security-headers";

const PUBLIC_CACHE = "public, max-age=0, s-maxage=300, stale-while-revalidate=86400";

function page(address: string, headers: Record<string, string> = {}, init: ResponseInit = {}) {
  return secureResponse(
    new Response("<html></html>", {
      ...init,
      headers: { "content-type": "text/html", ...init.headers },
    }),
    new Request(`https://jogomanager.com${address}`, { headers }),
    createCspNonce(),
  );
}

describe("headers of a published translation", () => {
  it("indexes it like the Portuguese page, clearing the old blanket noindex", () => {
    expect(PUBLIC_SEARCH_PAGES).toContain("/en/guides");
    for (const address of ["/en/guides", "/guias"]) {
      expect(page(address).headers.has("x-robots-tag")).toBe(false);
      const stale = page(address, {}, { headers: { "x-robots-tag": "noindex, follow" } });
      expect(stale.headers.has("x-robots-tag"), address).toBe(false);
    }
  });

  it("shares the public cache with visitors that only carry harmless cookies", () => {
    for (const address of ["/en/guides", "/en/guides/", "/guias"]) {
      expect(page(address).headers.get("cache-control"), address).toBe(PUBLIC_CACHE);
      const visitor = page(address, { cookie: "__cf_bm=visitor" });
      expect(visitor.headers.get("cache-control"), address).toBe(PUBLIC_CACHE);
      const member = page(address, { cookie: "sb-project-auth-token=secret" });
      expect(member.headers.get("cache-control"), address).toBe("no-store");
    }
  });

  it("does not open its neighbours or its own errors", () => {
    const failed = page("/en/guides", {}, { status: 500 });
    expect(failed.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(failed.headers.get("cache-control")).toBe("no-store");
    for (const address of ["/en", "/en/guias", "/es/guias"]) {
      const response = page(address);
      expect(response.headers.get("x-robots-tag"), address).toBe("noindex, follow");
      expect(response.headers.get("cache-control"), address).toBe("no-store");
    }
  });
});
