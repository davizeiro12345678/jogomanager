import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isLightweightCssPath } from "../lib/public-content-routes";

const stylesheet = vi.hoisted(() => ({ load: vi.fn<() => Promise<boolean>>() }));
const world = vi.hoisted(() => ({ ready: false, apply: vi.fn() }));
vi.mock("@/lib/game-stylesheet", () => ({ ensureGameStylesheet: stylesheet.load }));
vi.mock("@/lib/world", () => ({
  default: () => {
    if (!world.ready) world.apply();
  },
}));
vi.mock("@/components/game/QuickLive", () => ({ default: () => world.ready }));

beforeEach(() => {
  vi.resetModules();
  world.ready = false;
  world.apply.mockReset();
  stylesheet.load.mockReset().mockResolvedValue(true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("quick match startup", () => {
  it("shows selection without booting a career and initializes the world before live play", async () => {
    expect(isLightweightCssPath("/partida-rapida/")).toBe(true);
    expect(isLightweightCssPath("/dashboard")).toBe(false);
    expect(isLightweightCssPath("/guias")).toBe(true);
    world.apply.mockImplementation(() => {
      world.ready = true;
    });
    const { loadQuickLive } = await import("./quick-match-entry");
    expect(world.apply).not.toHaveBeenCalled();
    const preloaded = loadQuickLive();
    const clicked = loadQuickLive();
    expect(clicked).toBe(preloaded);
    expect((await clicked).default).toBeTypeOf("function");
    expect(world.ready).toBe(true);
    expect(world.apply).toHaveBeenCalledTimes(1);
    await loadQuickLive();
    expect(world.apply).toHaveBeenCalledTimes(1);
  });

  it("records individual opt-in startup phases and retries preparation after a stylesheet failure", async () => {
    vi.stubGlobal("location", { search: "?matchWorkerStartup=1" });
    const mark = vi.spyOn(performance, "mark");
    stylesheet.load.mockResolvedValueOnce(false);
    const { loadQuickLive } = await import("./quick-match-entry");
    const first = loadQuickLive();
    await first;
    const labels = mark.mock.calls.map(([label]) => label);
    expect(labels).toEqual(
      expect.arrayContaining([
        "pfm-match-worker-startup:quick-entry-requested",
        "pfm-match-worker-startup:quick-page-ready",
        "pfm-match-worker-startup:quick-world-ready",
        "pfm-match-worker-startup:quick-style-failed",
        "pfm-match-worker-startup:quick-entry-ready",
      ]),
    );
    expect(labels.at(-1)).toBe("pfm-match-worker-startup:quick-entry-ready");
    const later = loadQuickLive();
    expect(later).not.toBe(first);
    await later;
    expect(stylesheet.load).toHaveBeenCalledTimes(2);
    expect(mark).toHaveBeenCalledWith("pfm-match-worker-startup:quick-style-ready");
    expect(loadQuickLive()).toBe(later);
  });
});
