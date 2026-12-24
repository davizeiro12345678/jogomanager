import { describe, it, expect } from "vitest";
import {
  HighRefreshGovernor,
  highRefreshBudget,
  matchPixelRatio,
  MATCH_SCALES,
} from "./high-refresh";
import { RefreshCampaign } from "./refresh-campaign";
import { FrameMetrics } from "./frame-metrics";
import { DEFAULT_VISUAL } from "./visual-settings";
import { activeGraphicsPreset, graphicsPresetPatch } from "./graphics-presets";

describe("120 Hz presentation", () => {
  function run(g: HighRefreshGovernor, ms: number, seconds: number, gpu?: number) {
    for (let i = 0; i < (seconds * 1000) / ms; i++) g.sample(ms / 1000, gpu);
    return g.state();
  }
  it("applies exactly one physical scale at 1x and 2x", () => {
    for (const s of MATCH_SCALES) {
      expect(matchPixelRatio(1920, 1080, 1, s)).toBe(s);
      expect(matchPixelRatio(960, 540, 2, s)).toBe(s * 2);
      expect(matchPixelRatio(3840, 2160, 1, s)).toBe(s * 0.5);
    }
    expect(matchPixelRatio(1920, 1080, 1, 0.45)).toBe(0.8);
  });
  it("keeps registered presets distinct and user data intact", () => {
    const v = { ...DEFAULT_VISUAL, ...graphicsPresetPatch("performance120") };
    expect(activeGraphicsPreset(v)).toBe("performance120");
    expect(v.frameTarget).toBe(120);
    expect(v.broadcast).toBe(DEFAULT_VISUAL.broadcast);
    expect(graphicsPresetPatch("broadcast").frameTarget).toBe("auto");
  });
  it("drops effects before pixels and bounds emergency stages", () => {
    const g = new HighRefreshGovernor();
    expect(run(g, 12, 3.2, 11)).toMatchObject({ stage: 1, scale3d: 1 });
    expect(run(g, 12, 70, 11)).toMatchObject({ stage: 6, scale3d: 0.8 });
    expect(highRefreshBudget(g.state()).resolutionScale).toBe(0.8);
    // The sixth tier restores shadows first. Hold for the 12 s cooldown before restoring pixels.
    expect(run(g, 6.95, 11, 4)).toMatchObject({ stage: 5, scale3d: 0.8, shadows: true });
    expect(run(g, 6.95, 22, 4).scale3d).toBeGreaterThan(0.8);
  });
  it("retains pixels when CPU-bound and does not chase a steady 60 Hz monitor", () => {
    const a = new HighRefreshGovernor();
    expect(run(a, 12, 20, 4).stage).toBeGreaterThan(0);
    expect(a.state().scale3d).toBe(1);
    const budget = highRefreshBudget(a.state());
    expect(budget.heroPlayers).toBe(0);
    expect(budget.replayHeroPlayers).toBeGreaterThan(0);
    expect(run(new HighRefreshGovernor(), 1000 / 60, 18, 5).stage).toBe(0);
  });
  it("preserves resolution through sporadic long frames on an otherwise idle GPU", () => {
    const g = new HighRefreshGovernor();
    for (let i = 0; i < 2100; i++) g.sample(i % 20 === 0 ? 0.028 : 0.008, i % 18 === 0 ? 7.5 : 2);
    expect(g.state().scale3d).toBe(1);
    expect(g.state().cpuBound).toBe(true);
    expect(run(g, 12, 15, 9).scale3d).toBeLessThan(1);
  });
  it("keeps live rig construction out of the 120 Hz frame even during startup", () => {
    const budget = highRefreshBudget(new HighRefreshGovernor().state());
    expect(budget.heroPlayers).toBe(0);
    expect(budget.replayHeroPlayers).toBeGreaterThan(0);
  });
  it("reserves close-up detail without making the tactical or broadcast view build rigs", () => {
    const state = new HighRefreshGovernor().state();
    expect(highRefreshBudget(state, "player").heroPlayers).toBe(2);
    for (const mode of ["director", "goal", "cinematic", "rail", "behind", "sideline"] as const)
      expect(highRefreshBudget(state, mode).heroPlayers).toBe(1);
    for (const mode of ["tactical", "skycam", "fan", "broadcast"] as const)
      expect(highRefreshBudget(state, mode).heroPlayers).toBe(0);
  });
  it("restores the native pitch when a bottleneck switches from GPU to CPU at the floor", () => {
    const g = new HighRefreshGovernor();
    expect(run(g, 12, 50, 11).stage).toBe(6);
    expect(run(g, 12, 38, 3)).toMatchObject({ cpuBound: true, stage: 1, scale3d: 1 });
  });
  it("rejects an unhelpful trial without GPU measurements", () => {
    const g = new HighRefreshGovernor();
    expect(run(g, 12, 12).scale3d).toBe(1);
  });
  it("preserves scale transitions and requires physical, complete measurements", () => {
    const c = new RefreshCampaign(),
      m = new FrameMetrics(90000);
    for (let i = 0; i < 40000; i++) {
      m.add(7.5);
      c.record(i % 2 ? 1920 : 1536, i % 2 ? 1080 : 864, 7.5, 310000);
    }
    const ctx = {
      physical: true,
      uninterrupted: true,
      warmupMs: 60000,
      measurementMs: 300000,
      complete: true,
      maxDraws: 200,
      stable: true,
    };
    expect(c.report(m.summary(), ctx)).toMatchObject({
      singleRunPass: true,
      scaleChanges: 39999,
      msByPercent: { 80: 150000, 100: 150000 },
    });
    expect(c.report(m.summary(), { ...ctx, physical: false }).singleRunPass).toBe(false);
    c.record(1280, 720, 7, 3000);
    expect(c.report(m.summary(), ctx).reasons).toContain("resolution");
  });
});
