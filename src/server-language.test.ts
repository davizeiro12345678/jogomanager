import { beforeEach, expect, it, vi } from "vitest";

const prepared = vi.hoisted(() => [] as string[]);
const ssr = vi.hoisted(() =>
  vi.fn(
    () =>
      new Response(`<html><body>${prepared.join()}</body></html>`, {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
  ),
);
vi.mock("@tanstack/react-start/server-entry", () => ({ default: { fetch: ssr } }));
vi.mock("./i18n/language-loader", () => ({
  prepareLanguage: async (lang: string) => void prepared.push(lang),
}));

beforeEach(() => {
  prepared.length = 0;
});

const page = async (headers: HeadersInit) => {
  const server = (await import("./server")).default;
  return server.fetch(new Request("https://example.com/sobre", { headers }), {}, {});
};

it("has the reader's words ready before the page is drawn", async () => {
  expect(await (await page({ "accept-language": "ar-EG,ar;q=0.9" })).text()).toContain(">ar<");
});

it("tells every cache on the way that the page changes with the language", async () => {
  const response = await page({ "accept-language": "en" });
  expect(response.headers.get("vary")).toMatch(/\baccept-language\b/i);
  expect(response.headers.get("cdn-cache-control")).toBe("no-store");
});

it("keeps Portuguese for search robots, whatever they ask for", async () => {
  await page({
    "accept-language": "en-US",
    "user-agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  });
  expect(prepared).toEqual(["pt-BR"]);
});
