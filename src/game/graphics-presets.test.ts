import { describe, expect, it } from "vitest";
import { DEFAULT_VISUAL, resetVisual, setVisual } from "./visual-settings";
import {
  activeGraphicsPreset,
  GRAPHICS_PRESETS,
  graphicsPresetPatch,
  untouchedGraphics,
} from "./graphics-presets";

describe("graphics profile changes", () => {
  it("preserves club scenery and broadcast choices while switching every quality profile", () => {
    const original = {
      ...DEFAULT_VISUAL,
      weather: "chuva" as const,
      time: "noite" as const,
      byClub: { example: { grassTint: 0.4, mow: "diagonal" as const } },
      sponsors: ["example.com"],
      showFps: true,
      broadcast: { ...DEFAULT_VISUAL.broadcast, camera: "goal" as const },
    };
    for (const preset of GRAPHICS_PRESETS) {
      const changed = { ...original, ...graphicsPresetPatch(preset.id) };
      expect(activeGraphicsPreset(changed)).toBe(preset.id);
      expect(changed.byClub).toBe(original.byClub);
      expect(changed.broadcast).toBe(original.broadcast);
      expect(changed.sponsors).toBe(original.sponsors);
      expect(changed.weather).toBe("chuva");
      expect(changed.time).toBe("noite");
      expect(changed.showFps).toBe(true);
    }
  });

  it("does not call the game's own choice the player's settings", () => {
    expect(untouchedGraphics({ ...DEFAULT_VISUAL, weather: "chuva", showFps: true })).toBe(true);
    expect(untouchedGraphics({ ...DEFAULT_VISUAL, grassDensity: 0.4 })).toBe(false);
    expect(untouchedGraphics({ ...DEFAULT_VISUAL, ...graphicsPresetPatch("cinema") })).toBe(false);
  });

  it("identifies a manually edited profile as custom and leaves preset definitions immutable", () => {
    const patch = graphicsPresetPatch("broadcast");
    patch.resolutionScale = 0.72;
    expect(activeGraphicsPreset({ ...DEFAULT_VISUAL, ...patch })).toBeNull();
    expect(graphicsPresetPatch("broadcast").resolutionScale).toBe(1);
  });

  it.each([
    ["the target chips", { frameTarget: "auto" as const }, {}],
    ["60 FPS", { frameTarget: 60 as const }, {}],
    [
      "a quality button",
      { quality: "media" as const, frameTarget: "auto" as const },
      { quality: "media" },
    ],
  ])("gives back the player's own quality after 120 FPS through %s", (_name, exit, changed) => {
    const own = {
      quality: "baixa" as const,
      shadows: "ligadas" as const,
      postFx: true,
      postIntensity: 1.2,
      grassDensity: 0.4,
      particles: 0.5,
      resolutionScale: 0.9,
    };
    resetVisual();
    setVisual(own);
    const fast = setVisual(graphicsPresetPatch("performance120"));
    expect(fast).toMatchObject({ frameTarget: 120, shadows: "desligadas", postFx: false });
    // Pressing the same profile twice must not forget the original choice.
    setVisual(graphicsPresetPatch("performance120"));
    // An edit made meanwhile is kept.
    setVisual({ crowdDensity: 0.5 });
    const after = setVisual(exit);
    expect(after).toMatchObject({ ...own, crowdDensity: 0.5, ...changed });
    expect(after.before120).toBeUndefined();
    resetVisual();
  });

  it("lets another full profile replace 120 FPS completely", () => {
    resetVisual();
    setVisual(graphicsPresetPatch("performance120"));
    expect(activeGraphicsPreset(setVisual(graphicsPresetPatch("cinema")))).toBe("cinema");
    resetVisual();
  });

  it("provides performance120 targeting 120 FPS on alta with 100% initial 3D scale", () => {
    const patch = graphicsPresetPatch("performance120");
    expect(patch.quality).toBe("alta");
    expect(patch.adaptive).toBe(true);
    expect(patch.frameTarget).toBe(120);
    expect(patch.resolutionScale).toBe(1);
  });
});
