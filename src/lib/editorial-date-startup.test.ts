import { afterEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { CONTENT_UPDATED, SiteFooter } from "../components/SiteFooter";

async function footerAt(path: string) {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => createElement(SiteFooter, { path }) }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    isServer: true,
  });
  await router.load();
  return renderToStaticMarkup(createElement(RouterProvider, { router }));
}
afterEach(() => vi.restoreAllMocks());
it("renders the exact fixed editorial date without constructing an Intl formatter on hydration or rerender", async () => {
  const expected = new Date(`${CONTENT_UPDATED}T12:00:00Z`).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const formatter = vi.spyOn(Date.prototype, "toLocaleDateString");
  for (const path of ["/", "/guias", "/melhores-formacoes"]) {
    const time = (await footerAt(path)).match(/<time dateTime="([^"]*)">([^<]*)<\/time>/);
    expect(time?.[1]).toBe(CONTENT_UPDATED);
    expect(time?.[2]).toBe(expected);
  }
  expect(formatter).not.toHaveBeenCalled();
});
