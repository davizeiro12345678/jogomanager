import { afterEach, describe, expect, it, vi } from "vitest";

import type { Kit } from "@/game/kits";
import { clothAlbedo } from "@/game/player-morphology";
import { kitTextureFor } from "./kit-atlas";

/** A canvas that only remembers which colours it was asked to paint. */
function recordInks(): string[] {
  const inks: string[] = [];
  const context = new Proxy({} as Record<string, unknown>, {
    get: (_, key) =>
      key === "measureText"
        ? () => ({ width: 10 })
        : key === "createLinearGradient" || key === "createRadialGradient"
          ? () => ({ addColorStop: (_at: number, color: string) => inks.push(color) })
          : key === "getImageData" || key === "createImageData"
            ? () => ({ data: new Uint8ClampedArray(4) })
            : () => undefined,
    set: (_, key, value) => {
      if ((key === "fillStyle" || key === "strokeStyle") && typeof value === "string")
        inks.push(value);
      return true;
    },
  });
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => context }),
  });
  return inks;
}

const kit = (base: string, detail: string, pattern: Kit["pattern"]): Kit => ({
  base,
  detail,
  pattern,
  shorts: "#222222",
  socks: "#222222",
});

describe("printed shirt fabric", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps every pattern under the ceiling that the plain sleeves use", () => {
    for (const [base, detail, pattern] of [
      ["#1f3f95", "#ffffff", "sleeves"],
      ["#1f3f95", "#ffffff", "stripes"],
      ["#ffffff", "#7ec8e3", "sleeves"],
      ["#ffffff", "#7ec8e3", "gradient"],
    ] as const) {
      const inks = recordInks();
      expect(kitTextureFor(kit(base, detail, pattern), 9, undefined)).not.toBeNull();
      const body = pattern === "gradient" ? inks.slice(1, 3) : inks.slice(0, 2);
      expect(body, `${base} ${pattern}`).toEqual([clothAlbedo(base), clothAlbedo(detail)]);
    }
  });

  it("still prints a dark number on a yellow shirt", () => {
    const inks = recordInks();
    kitTextureFor(kit("#f5b400", "#101418", "solid"), 10, undefined);
    expect(clothAlbedo("#f5b400")).not.toBe("#f5b400");
    expect(inks.at(-1)).not.toBe("#ffffff");
    expect(inks).toContain("#101418");
  });
});
