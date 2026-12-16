import { describe, expect, it } from "vitest";
import {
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
