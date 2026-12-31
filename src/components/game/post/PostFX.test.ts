import { act, advance, createRoot, extend } from "@react-three/fiber";
import { EffectComposer, type Effect, type EffectPass, type Pass } from "postprocessing";
import { createElement, type ComponentProps } from "react";
import {
  Group,
  HalfFloatType,
  PerspectiveCamera,
  Vector3,
  type Mesh,
  type Object3D,
  type ShaderMaterial,
  type Texture,
  type Vector2,
} from "three";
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
  composers.length = 0;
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
async function match(setup: Partial<Picture>, floats = true) {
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
    render: vi.fn(),
    autoClear: true,
    extensions: { has: () => floats },
    getRenderTarget: () => null,
    setRenderTarget() {},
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
  return { camera, canvas, composer, focus, gl, resize, show };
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
      expect(prepare.mock.calls.filter(([, used]) => used === composer)).toHaveLength(1);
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
  it("cleans the light before the bloom and smooths the finished picture", async () => {
    const { composer } = await match(graded("match"));
    const clean = composer.passes.findIndex(
      (pass) => (pass as EffectPass).fullscreenMaterial?.name === "HdrSanitize",
    );
    const color = composer.passes.findIndex((pass) =>
      effectsOf(pass).some((effect) => effect.name === "BloomEffect"),
    );
    expect(clean).toBeGreaterThan(0);
    expect(clean).toBeLessThan(color);
    expect(effectsOf(composer.passes.at(-1)!).map((effect) => effect.name)).toEqual(["SMAAEffect"]);
    expect(composer.passes).toHaveLength(color + 2);
  });
});

describe("the Média level", () => {
  /** Draws one frame and tells which shaders drew it, in order. */
  async function frame({ gl }: Awaited<ReturnType<typeof match>>, at: number) {
    const shaders: ShaderMaterial[] = [];
    gl.render.mockImplementation((drawn: Object3D) => {
      const sheet = drawn.children[0] as Mesh | undefined;
      if (sheet?.isMesh) shaders.push(sheet.material as ShaderMaterial);
    });
    await act(async () => advance(at));
    return shaders;
  }

  it("does without the effect stack, from the first frame through a goal", async () => {
    const game = await match({ ...graded("match"), quality: "media" });
    const live = await frame(game, 1);
    expect(live.map((material) => material.name)).toEqual([
      "HdrSanitizeBright",
      ...Array(2).fill("GlowShrink"),
      ...Array(2).fill("GlowSpread"),
      "LeanPicture",
    ]);
    const versions = live.map((material) => material.version);
    for (const [index, moment] of goal.entries()) {
      await game.show(graded(moment));
      const next = await frame(game, 2 + index);
      expect(next.every((material, place) => material === live[place])).toBe(true);
      expect(next.map((material) => material.version)).toEqual(versions);
      expect(next.at(-1)!.uniforms["lut"]!.value).toBe(gradeLut("dia", "limpo", moment));
    }
    expect(composers).toHaveLength(0);
    expect(prepare).not.toHaveBeenCalled();
  });

  it("darkens and glows as the moment asks, also without a grade of its own", async () => {
    const game = await match({ ...plain("match"), quality: "media" });
    const amounts = async (at: number) => {
      const { bloom, vignette, lut } = (await frame(game, at)).at(-1)!.uniforms;
      return [bloom!.value, vignette!.value, lut!.value] as [number, number, Texture];
    };
    const [bloom, vignette, table] = await amounts(1);
    expect(table).toBe(gradeLut("dia", "limpo", "match"));
    await game.show(plain("drama"));
    const [brighter, darker] = await amounts(2);
    expect(brighter).toBeGreaterThan(bloom);
    expect(darker).toBeGreaterThan(vignette);
  });

  it("draws in half floats where packed ones are missing", async () => {
    const game = await match({ ...graded("match"), quality: "media" }, false);
    const [bright] = await frame(game, 1);
    expect((bright!.uniforms["inputBuffer"]!.value as Texture).type).toBe(HalfFloatType);
  });
});
