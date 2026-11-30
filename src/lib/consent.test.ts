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

it("keeps optional collection disabled if revoking a stored opt-in cannot be persisted", async () => {
  vi.resetModules();
  const { readConsent: read, saveConsent: save } = await import("./consent");
  const dispatchEvent = vi.fn();
  const prior = { analytics: true, telemetry: true, decidedAt: "2026-11-27T00:00:00.000Z" };
  vi.stubGlobal("window", {
    localStorage: {
      getItem: () => JSON.stringify(prior),
      setItem: () => {
        throw new DOMException("Storage denied", "SecurityError");
      },
    },
    dispatchEvent,
  });
  expect(read()).toEqual(prior);
  const safe = { analytics: false, telemetry: false, decidedAt: null };
  expect(save({ analytics: false, telemetry: false })).toEqual(safe);
  expect(read()).toEqual(safe);
  expect(dispatchEvent).toHaveBeenCalledWith(expect.objectContaining({ detail: safe }));
});

it("does not grant opt-in when a write fails and recovers when storage works again", async () => {
  vi.resetModules();
  const { readConsent: read, saveConsent: save } = await import("./consent");
  let stored: string | null = null;
  let blocked = true;
  vi.stubGlobal("window", {
    localStorage: {
      getItem: () => stored,
      setItem: (_key: string, value: string) => {
        if (blocked) throw new DOMException("Quota", "QuotaExceededError");
        stored = value;
      },
    },
    dispatchEvent: vi.fn(),
  });
  expect(save({ analytics: true, telemetry: true })).toEqual({
    analytics: false,
    telemetry: false,
    decidedAt: null,
  });
  expect(read().analytics).toBe(false);
  blocked = false;
  const persisted = save({ analytics: true, telemetry: false });
  expect(persisted.decidedAt).not.toBeNull();
  expect(read()).toEqual(persisted);
});
