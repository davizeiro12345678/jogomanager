import { describe, expect, it, vi } from "vitest";
import {
  ceremonyMode,
  ceremonyEnabled,
  getCeremonyMode,
  storeCeremony,
  storeCeremonyMode,
} from "./ceremony-prefs";

describe("ceremony-prefs", () => {
  it("supports complete, short, and off modes while preserving boolean helpers", () => {
    storeCeremonyMode("short");
    expect(getCeremonyMode()).toBe("short");
    expect(ceremonyEnabled()).toBe(true);

    storeCeremony(false);
    expect(getCeremonyMode()).toBe("off");
    expect(ceremonyEnabled()).toBe(false);

    storeCeremony(true);
    expect(getCeremonyMode()).toBe("complete");
    expect(ceremonyEnabled()).toBe(true);
  });
});

it("reads previous full-length preferences and honors short over the legacy opt-out", () => {
  const prefs = new Map([["manager3d.prematchIntro", "off"]]);
  vi.stubGlobal("localStorage", { getItem: (k: string) => prefs.get(k) ?? null });
  try {
    for (const key of ["on", "full", "complete"]) {
      prefs.set("manager3d.ceremony", key);
      expect(ceremonyMode()).toBe("full");
      expect(getCeremonyMode()).toBe("complete");
    }
    prefs.set("manager3d.ceremony", "short");
    expect(ceremonyMode()).toBe("short");
  } finally {
    vi.unstubAllGlobals();
  }
});
