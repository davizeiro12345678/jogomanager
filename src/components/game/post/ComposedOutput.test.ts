import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({
  three: {} as Record<string, unknown>,
  unmounts: [] as (() => void)[],
  props: null as Record<string, unknown> | null,
}));
vi.mock("@react-three/fiber", () => ({
  useFrame: () => undefined,
  useThree: (pick?: (state: unknown) => unknown) => (pick ? pick(hooks.three) : hooks.three),
}));
vi.mock("react", async (original) => {
  const actual = await original<typeof import("react")>();
  const run = (effect: () => (() => void) | undefined) => {
    const cleanup = effect();
    if (cleanup) hooks.unmounts.push(cleanup);
  };
  return { ...actual, useEffect: run, useLayoutEffect: run };
});
import { hasPendingStaticBatches, markStaticBatchPending } from "../stadium/static-batch-context";
import { ComposedOutput } from "./ComposedOutput";
import { PostFX } from "./LazyPostFX";
import { loadPostEffects } from "./preload-postfx";

function stage() {
  const context = Object.assign(new EventTarget(), { lost: false });
  const compile = vi.fn();
  const gl = {
    toneMapping: THREE.ACESFilmicToneMapping,
    info: { render: { frame: 0 }, programs: [] },
    domElement: context,
    getContext: () => ({ isContextLost: () => context.lost }),
    getRenderTarget: () => null,
    setRenderTarget: () => undefined,
    compile,
  };
  hooks.three = {
    gl,
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    invalidate: () => undefined,
  };
  return { gl, context };
}

const unmount = () => {
  for (const cleanup of hooks.unmounts.splice(0)) cleanup();
};
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  unmount();
  vi.useRealTimers();
});

it("warms the effects once for the match and lets them go with it", async () => {
  const { gl } = stage();
  const release = vi.fn();
  const warm = vi.fn(() => release);
  const effects = {};
  renderToStaticMarkup(
    createElement(ComposedOutput<object>, {
      enabled: true,
      load: async () => effects,
      warm,
      children: () => null,
    }),
  );
  await vi.advanceTimersByTimeAsync(100);
  expect(warm).toHaveBeenCalledExactlyOnceWith(effects, gl);
  expect(release).not.toHaveBeenCalled();
  unmount();
  expect(release).toHaveBeenCalledOnce();
});

it("warms them again on a context that came back", async () => {
  const { context } = stage();
  const releases = [vi.fn(), vi.fn()];
  const warm = vi.fn(() => releases[warm.mock.calls.length - 1]!);
  let joining = true;
  renderToStaticMarkup(
    createElement(ComposedOutput<object>, {
      enabled: true,
      load: async () => ({}),
      warm,
      joining: () => joining,
      children: () => null,
    }),
  );
  await vi.advanceTimersByTimeAsync(50);
  expect(warm).toHaveBeenCalledTimes(1);
  context.lost = true;
  joining = false;
  await vi.advanceTimersByTimeAsync(100);
  context.lost = false;
  context.dispatchEvent(new Event("webglcontextrestored"));
  await vi.advanceTimersByTimeAsync(100);
  expect(warm).toHaveBeenCalledTimes(2);
  expect(releases[0]).toHaveBeenCalledOnce();
  expect(releases[1]).not.toHaveBeenCalled();
});

it("makes the match wait for its merged stands and warms only the Média picture", async () => {
  stage();
  const element = (quality: "media" | "alta") =>
    PostFX({ quality, focusTarget: new THREE.Vector3() }) as unknown as {
      props: Parameters<typeof ComposedOutput<Awaited<ReturnType<typeof loadPostEffects>>>>[0];
    };
  const seen: ReturnType<typeof element>[] = [];
  const Probe = () => {
    seen.push(element("media"), element("alta"));
    return null;
  };
  renderToStaticMarkup(createElement(Probe));
  const [media, alta] = seen.map(({ props }) => props);
  const token = {};
  markStaticBatchPending(token, true);
  expect(media!.joining!()).toBe(true);
  markStaticBatchPending(token, false);
  expect(media!.joining!()).toBe(hasPendingStaticBatches());
  const module = { warmLeanPicture: vi.fn(() => () => undefined) };
  const gl = {} as THREE.WebGLRenderer;
  alta!.warm!(module as never, gl);
  expect(module.warmLeanPicture).not.toHaveBeenCalled();
  media!.warm!(module as never, gl);
  expect(module.warmLeanPicture).toHaveBeenCalledExactlyOnceWith(gl);
});
