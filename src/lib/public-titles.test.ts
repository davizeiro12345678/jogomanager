import { describe, expect, it, vi } from "vitest";
import { PUBLIC_PAGE_INVENTORY } from "./public-page-inventory";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options }),
}));
vi.mock("@/lib/real-football.functions", () => ({ getLeagueDigests: async () => [] }));

type Tag = Record<string, string>;
type RouteModule = { Route: { options: { head: () => Promise<{ meta: Tag[] }> } } };

const routeModules = import.meta.glob("../routes/*.tsx");
// One route draws every league table; its title comes from live data.
const pages = PUBLIC_PAGE_INVENTORY.map(({ path }) => path).filter(
  (path) => !path.startsWith("/tabelas/"),
);
const routeFile = (path: string) =>
  path === "/" ? "index" : path === "/tabelas" ? "tabelas.index" : path.slice(1);

/** Only the head is under test; the page behind it would load images, 3D and the store. */
const blankPage = () =>
  new Proxy({}, { has: () => true, get: (_, name) => (name === "then" ? undefined : () => null) });

async function readHeads() {
  vi.doMock("@/components/home/FootballHome", blankPage);
  for (const path of pages) vi.doMock(`@/pages/${routeFile(path)}`, blankPage);
  const heads: { path: string; title: string; description: string }[] = [];
  for (const path of pages) {
    const load = routeModules[`../routes/${routeFile(path)}.tsx`];
    if (!load) throw new Error(`No route file for ${path}`);
    const { meta } = await ((await load()) as RouteModule).Route.options.head();
    heads.push({
      path,
      title: meta.find((tag) => tag["title"])!["title"]!,
      description: meta.find((tag) => tag["name"] === "description")!["content"]!,
    });
  }
  return heads;
}
let reading: ReturnType<typeof readHeads> | undefined;
const publicHeads = () => (reading ??= readHeads());

describe("titles and descriptions of the public pages", () => {
  it("covers every authored page of the sitemap", async () => {
    expect(await publicHeads()).toHaveLength(22);
  });

  it("fits the title and the description in a search result", async () => {
    const long = (await publicHeads()).flatMap(({ path, title, description }) => [
      ...(title.length > 70 ? [`${path}: title with ${title.length}`] : []),
      ...(description.length > 160 ? [`${path}: description with ${description.length}`] : []),
    ]);
    expect(long).toEqual([]);
  });

  it("gives each page its own title and description", async () => {
    const heads = await publicHeads();
    expect(new Set(heads.map(({ title }) => title)).size).toBe(heads.length);
    expect(new Set(heads.map(({ description }) => description)).size).toBe(heads.length);
  });
});
