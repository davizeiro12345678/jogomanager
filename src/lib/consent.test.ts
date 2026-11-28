import { readFileSync } from "node:fs";
import { afterEach, expect, it, vi } from "vitest";
import { CONSENT_VISIBILITY_SCRIPT, readConsent } from "./consent";

afterEach(() => vi.unstubAllGlobals());

it("ships the inline consent bootstrap as static script text", () => {
  const source = readFileSync(new URL("./consent.ts", import.meta.url), "utf8");
  const script = source.match(/export const CONSENT_VISIBILITY_SCRIPT =\s*`([^`]*)`;/)?.[1];
  expect(script).toBe(CONSENT_VISIBILITY_SCRIPT);
});

it.each([null, 12, "", "not-a-date"])(
  "does not enable optional collection without a valid decision (%s)",
  (decidedAt) => {
    vi.stubGlobal("window", {
      localStorage: {
        getItem: () => JSON.stringify({ analytics: true, telemetry: true, decidedAt }),
      },
    });
    expect(readConsent()).toEqual({ analytics: false, telemetry: false, decidedAt: null });
  },
);

it("preserves an explicit valid decision", () => {
  const decision = { analytics: false, telemetry: true, decidedAt: "2026-11-27T00:00:00.000Z" };
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => (key === "pfm-consent-v1" ? JSON.stringify(decision) : null),
    },
  });
  expect(readConsent()).toEqual(decision);
});
