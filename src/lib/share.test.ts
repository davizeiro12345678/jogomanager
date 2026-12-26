import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { SiteFooter } from "@/components/SiteFooter";
import { SharePage } from "@/pages/compartilhar";
import { facebookDestination, SHARE_URL, shareDestinations } from "./share";

async function render(page: ComponentType) {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => createElement(page) }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    isServer: true,
  });
  await router.load();
  return renderToStaticMarkup(createElement(RouterProvider, { router }));
}

describe("share destinations", () => {
  it("keeps the address that site audits report as broken out of the footer", async () => {
    expect(shareDestinations().map(({ id }) => id)).toEqual([
      "whatsapp",
      "reddit",
      "telegram",
      "x",
    ]);
    const footer = await render(SiteFooter);
    expect(footer).toContain("https://wa.me/");
    expect(footer).not.toContain("facebook.com");
  });

  it("still offers Facebook on the share page, between Reddit and Telegram", async () => {
    const page = await render(SharePage);
    const hosts = ["wa.me", "www.reddit.com", "www.facebook.com", "t.me", "twitter.com"];
    const links = [...page.matchAll(/href="https:\/\/([^/"]+)/g)].map((match) => match[1]!);
    expect(links).toEqual(hosts);
    expect(facebookDestination().href).toContain(encodeURIComponent(SHARE_URL));
  });

  it("encodes the page and the text of each destination", () => {
    const url = `${SHARE_URL}/guias?a=1&b=2`;
    for (const { href } of [...shareDestinations(url, "Olá & até já"), facebookDestination(url)]) {
      expect(href).toContain(encodeURIComponent(url));
      expect(href).not.toContain("&b=2");
    }
  });
});
