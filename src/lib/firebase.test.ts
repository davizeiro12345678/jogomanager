import { afterEach, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({
  getAnalytics: vi.fn(() => ({ name: "analytics" })),
  isSupported: vi.fn(async () => true),
  setAnalyticsCollectionEnabled: vi.fn(),
}));
vi.mock("firebase/analytics", () => sdk);
vi.mock("firebase/app", () => ({
  getApps: () => [],
  initializeApp: (options: object) => ({ options }),
}));
vi.mock("./firebase-config.functions", () => ({ getFirebaseWebConfig: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

it("switches the statistics that already started off and on again", async () => {
  vi.stubGlobal("window", {});
  const { initFirebase, stopFirebaseAnalytics } = await import("./firebase");
  const config = {
    apiKey: "k",
    projectId: "p",
    appId: "a",
    messagingSenderId: "m",
    measurementId: "G-X",
  };
  const start = () => initFirebase({ analytics: true, config: config as never });

  await stopFirebaseAnalytics();
  expect(sdk.setAnalyticsCollectionEnabled).not.toHaveBeenCalled();
  await start();
  await stopFirebaseAnalytics();
  expect(sdk.setAnalyticsCollectionEnabled).toHaveBeenLastCalledWith({ name: "analytics" }, false);
  await start();
  expect(sdk.setAnalyticsCollectionEnabled).toHaveBeenLastCalledWith({ name: "analytics" }, true);
  expect(sdk.getAnalytics).toHaveBeenCalledOnce();
});
