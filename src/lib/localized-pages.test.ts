import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { LOCALIZED_METADATA } from "./localized-metadata";
import {
  LOCALIZED_PAGES,
  addressRewrite,
  internalPath,
  localizedAddress,
  localizedPageAt,
  localizedVersions,
  type LocalizedPage,
} from "./localized-pages";
import { PUBLIC_PAGE_INVENTORY } from "./public-page-inventory";

const PAGES: readonly LocalizedPage[] = [
  { path: "/", language: "en", address: "/en", updated: "2026-12-20" },
  { path: "/guias", language: "en", address: "/en/guides", updated: "2026-12-20" },
  { path: "/guias", language: "es", address: "/es/guias", updated: "2026-12-21" },
];

const repeated = (values: readonly string[]) => [
  ...new Set(values.filter((value, index) => values.indexOf(value) !== index)),
];

/** Everything that would publish a broken address. Run on the real list and on wrong ones. */
function listProblems(pages: readonly LocalizedPage[], now = new Date()): string[] {
  const inventory: ReadonlySet<string> = new Set(PUBLIC_PAGE_INVENTORY.map(({ path }) => path));
  const today = now.toISOString().slice(0, 10);
  const problems = pages.flatMap(({ path, language, address, updated }) => {
    const parsed = new Date(`${updated}T00:00:00Z`);
    const realDate =
      !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === updated;
    return [
      inventory.has(path) ? null : `${path}: not a public page`,
      /^\/(?:en|es)(?:\/[a-z0-9-]+)*$/.test(address) ? null : `${address}: malformed address`,
      address.split("/")[1] === language ? null : `${address}: prefix is not ${language}`,
      realDate ? null : `${address}: ${updated} is not a date`,
      realDate && updated > today ? `${address}: ${updated} is in the future` : null,
      LOCALIZED_METADATA[language]?.[path] ? null : `${address}: no title or description`,
    ].filter((problem) => problem !== null);
  });
  return [
    ...problems,
    ...repeated(pages.map(({ address }) => address)).map((address) => `${address}: repeated`),
    ...repeated(pages.map(({ path, language }) => `${language} ${path}`)).map(
      (version) => `${version}: two addresses`,
    ),
  ];
}

describe("list of translated pages", () => {
  it("starts empty and leaves the router without a rewrite", () => {
    expect(LOCALIZED_PAGES).toEqual([]);
    const unread = () => {
      throw new Error("An empty list must not read the address.");
    };
    expect(addressRewrite(unread)).toBeUndefined();
  });

  it("only holds pages that can be published", () => {
    expect(listProblems(LOCALIZED_PAGES)).toEqual([]);
    expect(listProblems(PAGES)).toEqual([]);
  });

  it.each<[string, Partial<LocalizedPage>, string]>([
    ["a path outside the inventory", { path: "/carreira" }, "/carreira: not a public page"],
    ["a trailing slash", { address: "/en/guides/" }, "/en/guides/: malformed address"],
    ["uppercase letters", { address: "/en/Guides" }, "/en/Guides: malformed address"],
    ["an address without prefix", { address: "/guides" }, "/guides: malformed address"],
    ["the prefix of another language", { address: "/es/guides" }, "/es/guides: prefix is not en"],
    ["an impossible date", { updated: "2026-02-30" }, "/en/guides: 2026-02-30 is not a date"],
    ["a loose date", { updated: "20/12/2026" }, "/en/guides: 20/12/2026 is not a date"],
    ["a future date", { updated: "2999-01-01" }, "/en/guides: 2999-01-01 is in the future"],
  ])("rejects %s", (_name, change, problem) => {
    const page: LocalizedPage = {
      path: "/guias",
      language: "en",
      address: "/en/guides",
      updated: "2026-12-20",
      ...change,
    };
    expect(listProblems([page])).toContain(problem);
  });

  it("rejects a page without its own title and description", () => {
    const words = LOCALIZED_METADATA.en as Record<string, unknown>;
    const titled = words["/guias"];
    delete words["/guias"];
    try {
      const page = { path: "/guias", language: "en", updated: "2026-12-20" } as const;
      expect(listProblems([{ ...page, address: "/en/guides" }])).toEqual([
        "/en/guides: no title or description",
      ]);
    } finally {
      words["/guias"] = titled;
    }
  });

  it("rejects two pages on one address and two addresses for one page", () => {
    const guides = PAGES[1]!;
    expect(listProblems([guides, { ...guides, path: "/" }])).toEqual(["/en/guides: repeated"]);
    expect(listProblems([guides, { ...guides, address: "/en/help" }])).toEqual([
      "en /guias: two addresses",
    ]);
  });

  it("never competes with a real route of the game", () => {
    const tree = readFileSync(new URL("../routeTree.gen.ts", import.meta.url), "utf8");
    expect(tree).toContain("'/guias'");
    expect(tree.match(/['"]\/(?:en|es)(?:\/[^'"]*)?['"]/g)).toBeNull();
  });
});

describe("translated addresses", () => {
  it("finds a page by its public address only", () => {
    expect(localizedPageAt("/en/guides", PAGES)?.path).toBe("/guias");
    expect(localizedPageAt("/en/guides/", PAGES)?.path).toBe("/guias");
    expect(localizedPageAt("/en/", PAGES)?.path).toBe("/");
    for (const address of ["/", "/guias", "/en/guias", "/en/regras", "/english", "/es"])
      expect(localizedPageAt(address, PAGES), address).toBeUndefined();
    expect(localizedPageAt("/en/guides")).toBeUndefined();
  });

  it("maps addresses and paths both ways", () => {
    expect(localizedVersions("/guias", PAGES).map(({ address }) => address)).toEqual([
      "/en/guides",
      "/es/guias",
    ]);
    expect(localizedVersions("/regras", PAGES)).toEqual([]);
    expect(internalPath("/es/guias/", PAGES)).toBe("/guias");
    expect(internalPath("/en/guias", PAGES)).toBe("/en/guias");
    expect(internalPath("/tabelas/", PAGES)).toBe("/tabelas/");
    expect(localizedAddress("/guias", "es", PAGES)).toBe("/es/guias");
    expect(localizedAddress("/regras", "es", PAGES)).toBe("/regras");
    expect(localizedAddress("/guias", "pt", PAGES)).toBe("/guias");
    expect(localizedAddress("/guias", "en")).toBe("/guias");
  });

  it("reads the current address on every call and never changes the URL it receives", () => {
    let current = "/en";
    const rewrite = addressRewrite(() => current, PAGES)!;
    const output = (href: string) => {
      const url = new URL(href, "https://jogomanager.com");
      const before = url.href;
      const result = rewrite.output!({ url });
      expect(url.href).toBe(before);
      return result === undefined ? undefined : String(result);
    };
    expect(output("/guias?a=1#b")).toBe("https://jogomanager.com/en/guides?a=1#b");
    current = "/es/guias";
    expect(output("/guias")).toBe("https://jogomanager.com/es/guias");
    // The Spanish home is not listed, so its link goes to the Portuguese one.
    expect(output("/")).toBeUndefined();
    current = "/guias";
    expect(output("/guias")).toBeUndefined();
    current = "/en/guias";
    expect(output("/guias")).toBeUndefined();
  });
});

it("has the router change the addresses as soon as one page is listed", () => {
  const router = readFileSync(new URL("../router.tsx", import.meta.url), "utf8");
  expect(LOCALIZED_PAGES.length === 0 || router.includes("addressRewrite")).toBe(true);
});
