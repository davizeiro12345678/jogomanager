import { afterEach, describe, expect, it, vi } from "vitest";

type MockLink = {
  rel: string;
  href: string;
  onload: null | (() => void);
  onerror: null | (() => void);
  remove: () => void;
};

const setup = async () => {
  vi.resetModules();
  const links: MockLink[] = [];
  const active = new Set<MockLink>();
  vi.stubGlobal("document", {
    querySelectorAll: () => [...active],
    createElement: () => {
      const link: MockLink = {
        rel: "",
        href: "",
        onload: null,
        onerror: null,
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

afterEach(() => vi.unstubAllGlobals());

describe("live match stylesheet", () => {
  it("shares one request and recovers a failed game stylesheet without leaving duplicates", async () => {
    const { ensureGameStylesheet, links, active } = await setup();
    const request = ensureGameStylesheet();
    expect(ensureGameStylesheet()).toBe(request);
    expect(links).toHaveLength(1);
    links[0]?.onerror?.();
    expect(links).toHaveLength(2);
    expect([...active]).toEqual([links[1]]);
    links[1]?.onload?.();
    await expect(request).resolves.toBe(true);
    expect(ensureGameStylesheet()).toBe(request);
    expect(links).toHaveLength(2);
  });

  it("bounds retries and allows a later entry to retry after both attempts fail", async () => {
    const { ensureGameStylesheet, links, active } = await setup();
    const failed = ensureGameStylesheet();
    links[0]?.onerror?.();
    links[1]?.onerror?.();
    await expect(failed).resolves.toBe(false);
    expect(active.size).toBe(0);
    expect(links).toHaveLength(2);

    const later = ensureGameStylesheet();
    expect(later).not.toBe(failed);
    expect(links).toHaveLength(3);
    links[2]?.onload?.();
    await expect(later).resolves.toBe(true);
  });
});
