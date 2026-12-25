import { act, advance, createRoot, extend } from "@react-three/fiber";
import { EffectComposer, type Effect, type EffectPass, type Pass } from "postprocessing";
import { createElement, type ComponentProps } from "react";
import { Group, PerspectiveCamera, Vector3, type Texture, type Vector2 } from "three";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { gradeLut } from "@/game/graphics/grade";
import { focusRangeAt } from "./presets";

const prepare = vi.hoisted(() => vi.fn());
vi.mock("./sleeping-passes", () => ({ prepareSleepingPasses: prepare }));
const { PostFX } = await import("./PostFX");
type Picture = ComponentProps<typeof PostFX>;

const effectsOf = (pass: Pass) => (pass as unknown as { effects?: Effect[] }).effects ?? [];
const named = (composer: EffectComposer, name: string) =>
  composer.passes.flatMap(effectsOf).find((effect) => effect.name === name);
/** Everything that would have to be built again if any of it changed. */
const built = (composer: EffectComposer) =>
  composer.passes.map((pass) => {
    const material = (pass as EffectPass).fullscreenMaterial as { version?: number } | null;
    return [pass, material, material?.version, ...effectsOf(pass)];
  });
const awake = (composer: EffectComposer) => composer.passes.map((pass) => pass.enabled);

/** Every composer a pass was added to, the current match's last. */
const composers: EffectComposer[] = [];
const addPass = EffectComposer.prototype.addPass;
const unmounts: (() => Promise<void>)[] = [];
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  prepare.mockReset().mockResolvedValue(0);
  vi.spyOn(EffectComposer.prototype, "addPass").mockImplementation(function (
    this: EffectComposer,
    ...place
  ) {
    composers.push(this);
    addPass.apply(this, place);
  });
});
afterEach(async () => {
  for (const unmount of unmounts.splice(0)) await unmount();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** The real composer and effects, on a renderer with no graphics behind it. */
async function match(setup: Partial<Picture>) {
  extend({ Group });
  const camera = new PerspectiveCamera();
  camera.position.set(0, 1, 12);
  const canvas = Object.assign(new EventTarget(), { style: {} });
  const size = { width: 640, height: 360, top: 0, left: 0 };
  const fill = (target: Vector2) => target.set(size.width, size.height);
  const gl = {
    domElement: canvas,
    capabilities: {},
    xr: { addEventListener() {}, removeEventListener() {} },
    getContext: () => ({ getContextAttributes: () => ({}), isContextLost: () => false }),
    getSize: fill,
    getDrawingBufferSize: fill,
    getPixelRatio: () => 1,
    setPixelRatio() {},
    setSize() {},
    render() {},
  };
  const root = createRoot(canvas as unknown as HTMLCanvasElement);
  const focus = new Vector3(3, 1, -4);
  let current = { quality: "alta", time: "dia", focusTarget: focus, ...setup } as Picture;
  const show = async (change: Partial<Picture>) => {
    current = { ...current, ...change };
    await act(async () => root.render(createElement(PostFX, current)));
  };
  const resize = (width: number) =>
    act(async () => {
      size.width = width;
      await root.configure({ gl: gl as never, camera, frameloop: "never", size: { ...size } });
    });
  await resize(640);
  unmounts.push(() => act(async () => root.unmount()));
  await show({ moment: "match" });
  await act(() => vi.advanceTimersByTimeAsync(1500));
  const composer = composers.at(-1)!;
  return { camera, canvas, composer, focus, resize, show };
}

type Moment = NonNullable<Picture["moment"]>;
const goal: readonly Moment[] = ["drama", "replay", "match"];
const plain = (moment: Moment): Partial<Picture> => ({ moment });
const graded = (moment: Moment): Partial<Picture> => ({
  moment,
  grading: { time: "dia", weather: "limpo", moment },
});

describe("a goal", () => {
  it.each([
    ["broadcast", {}],
    ["cinema", { cinematic: true }],
    ["director", { cinematic: true, liveDirector: true }],
    ["phone", { quality: "media" }],
  ] as [string, Partial<Picture>][])("builds nothing again: %s", async (_name, setup) => {
    for (const look of [graded, plain]) {
      const { composer, show } = await match({ ...setup, ...look("match") });
      const before = built(composer);
      for (const moment of goal) {
        await show(look(moment));
        expect(composers.at(-1)).toBe(composer);
        const after = built(composer);
        expect(after.map((parts) => parts.length)).toEqual(before.map((parts) => parts.length));
        const rebuilt = after.flat().filter((part, index) => part !== before.flat()[index]);
        expect(rebuilt).toHaveLength(0);
      }
      await act(() => vi.advanceTimersByTimeAsync(5000));
      const lenses = setup.quality === "media" ? 0 : 1;
      expect(prepare.mock.calls.filter(([, used]) => used === composer)).toHaveLength(lenses);
    }
  });

  it("wakes the lens for its own moments and lets it sleep in live play", async () => {
    const { composer, show } = await match(graded("match"));
    const [scene, occlusion, focus, fringe, clean, color, edges, ...rest] = composer.passes;
    expect(rest).toHaveLength(0);
    expect(effectsOf(focus!).map((effect) => effect.name)).toEqual(["DepthOfFieldEffect"]);
    expect(effectsOf(fringe!)).toHaveLength(2);
    expect(clean!.enabled && color!.enabled).toBe(true);
    const live = [true, false, false, false, true, true, true];
    expect(awake(composer)).toEqual(live);
    expect(scene!.needsDepthBlit).toBe(false);
    for (const moment of ["drama", "replay"] as const) {
      await show(graded(moment));
      expect(awake(composer)).toEqual(live.map(() => true));
      expect(scene!.needsDepthBlit).toBe(true);
    }
    await show(graded("match"));
    expect(awake(composer)).toEqual(live);
    expect(occlusion!.renderToScreen).toBe(false);
    expect(edges!.renderToScreen).toBe(true);
  });

  it("does not draw the nets and flags of the match again for the occlusion", async () => {
    const { composer } = await match(graded("match"));
    const occlusion = composer.passes[1] as unknown as {
      autoDetectTransparency: boolean;
      configuration: { transparencyAware: boolean };
    };
    expect(occlusion.configuration.transparencyAware).toBe(false);
    expect(occlusion.autoDetectTransparency).toBe(false);
  });

  it("only swaps the table of the color grade", async () => {
    const { composer, show } = await match(graded("match"));
    const table = () => named(composer, "LUT3DEffect")!.uniforms.get("lut")!.value as Texture;
    for (const moment of goal) {
      await show(graded(moment));
      expect(table()).toBe(gradeLut("dia", "limpo", moment));
    }
  });

  it("keeps the lens on the player while he and the camera move", async () => {
    const { camera, composer, focus, show } = await match(graded("match"));
    composer.render = () => {};
    await show(graded("drama"));
    const lens = named(composer, "DepthOfFieldEffect") as Effect & {
      target: Vector3;
      cocMaterial: { focusRange: number };
    };
    for (const x of [10, 30]) {
      focus.setX(x);
      await act(async () => advance(x));
      expect(lens.target.x).toBe(x);
      expect(lens.cocMaterial.focusRange).toBe(focusRangeAt(camera.position.distanceTo(focus)));
    }
  });
});

describe("preparing the lens", () => {
  it("starts over after everything that throws the work away", async () => {
    const { canvas, resize, show } = await match(graded("match"));
    const settled = async () => {
      prepare.mockClear();
      await act(() => vi.advanceTimersByTimeAsync(1500));
      return prepare.mock.calls.length;
    };
    expect(await settled()).toBe(0);
    await resize(900);
    expect(await settled()).toBe(1);
    await show({ cinematic: true, liveDirector: true });
    expect(await settled()).toBe(1);
    canvas.dispatchEvent(new Event("webglcontextrestored"));
    expect(await settled()).toBe(1);
  });

  it("gives up when the match closes", async () => {
    await match(graded("match"));
    const signal = prepare.mock.calls[0]![4] as AbortSignal;
    expect(signal.aborted).toBe(false);
    await unmounts.pop()!();
    expect(signal.aborted).toBe(true);
  });
});

describe("the order of the picture", () => {
  it.each(["alta", "media"] as const)(
    "cleans the light before the bloom at %s",
    async (quality) => {
      const { composer } = await match({ ...graded("match"), quality });
      const clean = composer.passes.findIndex(
        (pass) => (pass as EffectPass).fullscreenMaterial?.name === "HdrSanitize",
      );
      const color = composer.passes.findIndex((pass) =>
        effectsOf(pass).some((effect) => effect.name === "BloomEffect"),
      );
      expect(clean).toBeGreaterThan(0);
      expect(clean).toBeLessThan(color);
      // Full quality smooths the finished picture; a phone saves that extra pass.
      const last = effectsOf(composer.passes.at(-1)!).map((effect) => effect.name);
      expect(last[0]).toBe("SMAAEffect");
      expect(last).toHaveLength(quality === "alta" ? 1 : 5);
      expect(composer.passes.length - 1).toBe(quality === "alta" ? color + 1 : color);
    },
  );
});
