import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(import.meta.dirname, "..");
const STATIC_IMPORT =
  /^(?:import|export)\s+(?!type\b)(?:[\w*{][^;"']*?\sfrom\s+)?["']([^"']+)["']/gm;

function resolve(specifier: string, from: string): string | null {
  const target = specifier.startsWith("@/")
    ? path.join(SRC, specifier.slice(2))
    : specifier.startsWith(".")
      ? path.resolve(path.dirname(from), specifier)
      : null;
  if (!target) return null;
  return (
    [target, `${target}.ts`, `${target}.tsx`, path.join(target, "index.ts")].find(
      (file) => /\.tsx?$/.test(file) && existsSync(file),
    ) ?? null
  );
}

/** The chain of static imports that puts `wanted` in the way of `page`, if any. */
function chainTo(page: string, wanted: RegExp): string[] | null {
  const start = path.join(SRC, page);
  const cameFrom = new Map<string, string | null>([[start, null]]);
  for (const file of cameFrom.keys()) {
    for (const [, specifier] of readFileSync(file, "utf8").matchAll(STATIC_IMPORT)) {
      if (wanted.test(specifier!)) {
        const chain = [specifier!];
        for (let at: string | null = file; at; at = cameFrom.get(at) ?? null)
          chain.unshift(path.relative(SRC, at).replaceAll("\\", "/"));
        return chain;
      }
      const next = resolve(specifier!, file);
      if (next && !cameFrom.has(next)) cameFrom.set(next, file);
    }
  }
  return null;
}

describe("the career's everyday pages do not wait for the 3D engine", () => {
  // Only what a page needs before it can be read: files it asks for later, such
  // as the player sheet, are not followed. The bundle comparison does not measure
  // these routes, and one stray import here would hold them back by 100 KB.
  it.each([
    "dashboard",
    "squad",
    "tactics",
    "training",
    "pre-jogo",
    "carreira",
    "league",
    "cup",
    "stats",
    "history",
    "news",
    "coletiva",
    "temporada-automatica",
    "sandbox",
    "transfers",
    "scouting",
    "finances",
    "club",
    "loja",
    "compras",
    "produtos",
  ])("%s", (name) => {
    expect(chainTo(`pages/${name}.tsx`, /^(?:three|@react-three\/)/)).toBeNull();
  });

  it("finds a chain where there is one", () => {
    expect(chainTo("game/player-model.ts", /^three/)).toEqual([
      "game/player-model.ts",
      "game/kits.ts",
      "three",
    ]);
  });
});
