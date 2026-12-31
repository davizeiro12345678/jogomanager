import { describe, expect, it } from "vitest";
import { resolveStadiumFamily, type StadiumFamilyId } from "./stadium-family";

describe("resolveStadiumFamily", () => {
  it("resolves all five stadium families deterministically and preserves PBR steel invariants", () => {
    const seen = new Set<StadiumFamilyId>();
    const samples = [
      resolveStadiumFamily("small_town", 62),
      resolveStadiumFamily("classic_club", 71),
      resolveStadiumFamily("modern_fc", 76),
      resolveStadiumFamily("big_city", 82),
      resolveStadiumFamily("fla", 85),
    ];
    for (const family of samples) {
      seen.add(family.id);
      expect(family.steelMetalness).toBeGreaterThanOrEqual(0.6);
      expect(family.steelRoughness).toBeGreaterThan(0.4);
    }
    expect(seen).toEqual(
      new Set(["municipal", "tradicional", "arena_moderna", "grande_estadio", "monumental"]),
    );
    expect(resolveStadiumFamily("fla")).toBe(resolveStadiumFamily("fla"));
  });

  it("falls back to arena_moderna when club data is missing", () => {
    expect(resolveStadiumFamily(undefined, undefined).id).toBe("arena_moderna");
    expect(resolveStadiumFamily("", null).id).toBe("arena_moderna");
  });
});
