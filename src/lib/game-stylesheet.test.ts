import { afterEach, describe, expect, it, vi } from "vitest";

type MockLink = {
  rel: string;
  href: string;
  sheet: object | null;
  getAttribute: (name: string) => string | null;
  addEventListener: (name: string, callback: () => void) => void;
  removeEventListener: (name: string) => void;
  dispatch: (name: "load" | "error") => void;
  remove: () => void;
};

const setup = async () => {
  vi.resetModules();
  const links: MockLink[] = [];
  const active = new Set<MockLink>();
  vi.stubGlobal("window", { setTimeout, clearTimeout });
  vi.stubGlobal("document", {
    querySelectorAll: () => [...active],
    createElement: () => {
      const callbacks = new Map<string, () => void>();
      const link: MockLink = {
        rel: "",
        href: "",
        sheet: null,
        getAttribute: (name) => (name === "href" ? link.href : null),
        addEventListener: (name, callback) => callbacks.set(name, callback),
        removeEventListener: (name) => callbacks.delete(name),
        dispatch: (name) => {
          if (name === "load") link.sheet = {};
          callbacks.get(name)?.();
        },
        remove: () => {
          active.delete(link);
        },
      };
      return link;
    },
    head: {
      appendChild: (link: MockLink) => {
        active.add(link);
        links.push(link);
      },
    },
  });
  const style = await import("./game-stylesheet");
  return { ...style, links, active };
};

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("live match stylesheet", () => {
  it("shares one request and recovers a failed game stylesheet without leaving duplicates", async () => {
    const { ensureGameStylesheet, links, active } = await setup();
    const request = ensureGameStylesheet();
    expect(ensureGameStylesheet()).toBe(request);
    expect(links).toHaveLength(1);
    links[0]?.dispatch("error");
    expect(links).toHaveLength(2);
    expect([...active]).toEqual([links[1]]);
    links[1]?.dispatch("load");
    await expect(request).resolves.toBe(true);
    await expect(ensureGameStylesheet()).resolves.toBe(true);
    expect(links).toHaveLength(2);
  });

  it("bounds retries and allows a later entry to retry after both attempts fail", async () => {
    const { ensureGameStylesheet, links, active } = await setup();
    const failed = ensureGameStylesheet();
    links[0]?.dispatch("error");
    links[1]?.dispatch("error");
    await expect(failed).resolves.toBe(false);
    expect(active.size).toBe(0);
    expect(links).toHaveLength(2);

    const later = ensureGameStylesheet();
    expect(later).not.toBe(failed);
    expect(links).toHaveLength(3);
    links[2]?.dispatch("load");
    await expect(later).resolves.toBe(true);
  });

  it("waits for a pending route stylesheet and recovers when its link is later removed", async () => {
    const { ensureGameStylesheet, links, GAME_STYLESHEET_URL } = await setup();
    const routeLink = document.createElement("link") as unknown as MockLink;
    routeLink.href = GAME_STYLESHEET_URL;
    document.head.appendChild(routeLink as unknown as HTMLLinkElement);
    const loading = ensureGameStylesheet();
    expect(links).toEqual([routeLink]);
    expect(ensureGameStylesheet()).toBe(loading);
    routeLink.dispatch("load");
    await expect(loading).resolves.toBe(true);
    routeLink.remove();
    const next = ensureGameStylesheet();
    expect(links).toHaveLength(2);
    links[1]?.dispatch("load");
    await expect(next).resolves.toBe(true);
  });

  it("stops waiting when neither stylesheet request completes", async () => {
    vi.useFakeTimers();
    const { ensureGameStylesheet, links, active } = await setup();
    const loading = ensureGameStylesheet();
    await vi.runAllTimersAsync();
    await expect(loading).resolves.toBe(false);
    expect(links).toHaveLength(2);
    expect(active.size).toBe(0);
  });
});
