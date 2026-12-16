import { afterEach, expect, it, vi } from "vitest";
import { venueProfile, venueFamily } from "./venue-profile";
import { buildArenaArchitecture } from "@/components/game/stadium/arena-architecture-builder";
import { crowdBackdropRing } from "./crowd-backdrop-geometry";
import { ceremonyMode, storeCeremonyMode } from "./ceremony-prefs";

afterEach(() => vi.unstubAllGlobals());
it("chooses the home venue by real capacity with an unchanged legacy fallback", () => {
  expect([undefined, 0, NaN, 12500, 15000, 30000, 50000, 70000].map(venueFamily)).toEqual([
    "default",
    "default",
    "default",
    "municipal",
    "traditional",
    "modern",
    "grand",
    "monumental",
  ]);
  expect(venueProfile("test", 12000).roof).toBe("parcial");
});
it("keeps the architectural families in three permanent batches", () => {
  const signatures = new Set<string>();
  for (const capacity of [11500, 22000, 34000, 62000, 92000]) {
    const { family, roof } = venueProfile("test", capacity);
    const result = buildArenaArchitecture(11, "#329954", true, family, roof);
    expect(result.meshes).toHaveLength(3);
    const parts = [...result.meshes, ...result.cameraSideMeshes];
    signatures.add(parts.map((m) => m.geometry.index?.count).join(","));
    for (const mesh of parts) {
      expect([...mesh.geometry.getAttribute("position").array].every(Number.isFinite)).toBe(true);
      mesh.geometry.dispose();
    }
    result.materials.forEach((m) => m.dispose());
  }
  expect(signatures.size).toBe(5);
});
it("uses one non-repeating crowd atlas per stand across the 20 rows", () => {
  const g = crowdBackdropRing(11, true);
  expect(g.groups).toHaveLength(0);
  expect(g.index!.count).toBe(480);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i += 4) {
    expect(uv.getY(i) - uv.getY(i + 2)).toBeCloseTo(0.05, 5);
    expect(uv.getY(i + 2)).toBeCloseTo(((i / 4) % 20) / 20, 5);
  }
  g.dispose();
});
it("retains opt-outs and legacy openings, and switches between all modes", () => {
  const map = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => map.set(k, v),
  });
  expect(ceremonyMode()).toBe("short");
  map.set("manager3d.prematchIntro", "off");
  expect(ceremonyMode()).toBe("off");
  map.set("manager3d.ceremony", "on");
  expect(ceremonyMode()).toBe("full");
  for (const mode of ["off", "full", "short"] as const) {
    storeCeremonyMode(mode);
    expect(ceremonyMode()).toBe(mode);
  }
});
