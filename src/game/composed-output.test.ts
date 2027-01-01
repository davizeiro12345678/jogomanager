import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";

import {
  compileForOutput,
  isOutputHeld,
  prepareOnLiveContext,
  prepareOutput,
  setComposedTarget,
  setOutputHeld,
  setSideDraws,
  type OutputRenderer,
} from "./composed-output";

type Program = { isReady: () => boolean };

function fakeRenderer(readyAfter = 0) {
  const canvas = "canvas";
  let target: unknown = null;
  const seen: { target: unknown; objects: THREE.Object3D[] }[] = [];
  const programs: Program[] = [];
  const compiled = new Set<THREE.Material>();
  const compile = vi.fn((object: THREE.Object3D) => {
    const objects: THREE.Object3D[] = [];
    object.traverse((node) => {
      const material = (node as THREE.Mesh).material as THREE.Material | undefined;
      if (!material) return;
      objects.push(node);
      if (compiled.has(material)) return;
      compiled.add(material);
      let polls = 0;
      programs.push({ isReady: () => polls++ >= readyAfter });
    });
    seen.push({ target: target ?? canvas, objects });
    return new Set<THREE.Material>();
  });
  const renderer = {
    compile,
    getRenderTarget: () => target,
    setRenderTarget: (next: unknown) => void (target = next),
    info: { programs },
  } as unknown as OutputRenderer;
  return { renderer, seen, programs, compile, canvas, current: () => target };
}

function meshes(count: number) {
  const scene = new THREE.Scene();
  for (let i = 0; i < count; i++)
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
  return scene;
}

describe("composed output programs", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const camera = new THREE.PerspectiveCamera();
  const target = {} as THREE.WebGLRenderTarget;

  it("submits programs for the canvas until the picture is composed offscreen", () => {
    const { renderer, seen, canvas, current } = fakeRenderer();
    const compile = () => renderer.compile(new THREE.Object3D(), camera);
    compileForOutput(renderer, compile);
    setComposedTarget(renderer, target);
    compileForOutput(renderer, compile);
    expect(seen.map((entry) => entry.target)).toEqual([canvas, target]);
    expect(current()).toBeNull();
    setComposedTarget(renderer, null);
    compileForOutput(renderer, compile);
    expect(seen.at(-1)!.target).toBe(canvas);
  });

  it("restores the active render target when a submission throws", () => {
    const { renderer, current } = fakeRenderer();
    setComposedTarget(renderer, target);
    expect(() =>
      compileForOutput(renderer, () => {
        throw new Error("driver");
      }),
    ).toThrow("driver");
    expect(current()).toBeNull();
  });

  it("covers hidden meshes, waits for the driver and picks up late arrivals", async () => {
    const { renderer, programs, seen } = fakeRenderer(3);
    setComposedTarget(renderer, target);
    const scene = meshes(5);
    scene.children[2]!.visible = false;
    const done = vi.fn();
    void prepareOutput(renderer, scene, camera, new AbortController().signal).then(done);
    await vi.advanceTimersByTimeAsync(20);
    expect(programs).toHaveLength(5);
    expect(done).not.toHaveBeenCalled();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
    await vi.advanceTimersByTimeAsync(3000);
    expect(programs).toHaveLength(6);
    expect(done).toHaveBeenCalledWith("ready");
    expect(new Set(seen.map((entry) => entry.target))).toEqual(new Set([target]));
  });

  it("submits at once and skips the second pass behind a loading state when programs are cached", async () => {
    const { renderer, programs, compile } = fakeRenderer();
    const done = vi.fn();
    const scene = meshes(40);
    void prepareOutput(renderer, scene, camera, new AbortController().signal, {
      held: true,
    }).then(done);
    expect(programs).toHaveLength(40);
    await vi.advanceTimersByTimeAsync(0);
    expect(done).toHaveBeenCalledWith("ready");
    // Forty meshes in slices of eight, once.
    expect(compile).toHaveBeenCalledTimes(5);
  });

  it("gives pieces that still join the scene a pass of their own", async () => {
    const { renderer, programs } = fakeRenderer();
    const scene = meshes(4);
    let joining = true;
    const done = vi.fn();
    void prepareOutput(renderer, scene, camera, new AbortController().signal, {
      held: true,
      joining: () => joining,
    }).then(done);
    await vi.advanceTimersByTimeAsync(200);
    // Cached programs would have ended the wait here, before the merged stands came.
    expect(done).not.toHaveBeenCalled();
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()));
    joining = false;
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toHaveBeenCalledWith("ready");
    expect(programs).toHaveLength(5);
  });

  it("never waits for ever for a piece that does not come", async () => {
    const { renderer } = fakeRenderer();
    const done = vi.fn();
    void prepareOutput(renderer, meshes(1), camera, new AbortController().signal, {
      held: true,
      timeoutMs: 400,
      joining: () => true,
    }).then(done);
    await vi.advanceTimersByTimeAsync(600);
    expect(done).toHaveBeenCalledWith("timed-out");
  });

  it("prepares what is drawn by hand for the target it is drawn into", async () => {
    const { renderer, seen, current } = fakeRenderer();
    setComposedTarget(renderer, target);
    const scene = meshes(1);
    const mask = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial());
    const own = {} as THREE.WebGLRenderTarget;
    setSideDraws(scene.children[0]!, [{ object: mask, target: own }]);
    void prepareOutput(renderer, scene, camera, new AbortController().signal, { held: true });
    await vi.advanceTimersByTimeAsync(100);
    const drawn = seen.filter((entry) => entry.objects.includes(mask));
    expect(drawn.map((entry) => entry.target)).toEqual([own]);
    expect(current()).toBeNull();
  });

  it("prepares the canvas programs while the composed picture is still in use", async () => {
    const { renderer, seen, canvas } = fakeRenderer();
    const composer = THREE.NoToneMapping;
    const toneMappings: unknown[] = [];
    renderer.toneMapping = composer;
    const compile = renderer.compile;
    renderer.compile = (...submission) => {
      toneMappings.push(renderer.toneMapping);
      return compile(...submission);
    };
    setComposedTarget(renderer, target);
    const done = vi.fn();
    void prepareOutput(renderer, meshes(3), camera, new AbortController().signal, {
      output: { target: null, toneMapping: THREE.ACESFilmicToneMapping },
    }).then(done);
    await vi.advanceTimersByTimeAsync(100);
    expect(done).toHaveBeenCalledWith("ready");
    expect(new Set(seen.map((entry) => entry.target))).toEqual(new Set([canvas]));
    expect(new Set(toneMappings)).toEqual(new Set([THREE.ACESFilmicToneMapping]));
    expect(renderer.toneMapping).toBe(composer);
  });

  it("gives up on an unresponsive driver and stops when cancelled", async () => {
    const slow = fakeRenderer(Number.POSITIVE_INFINITY);
    const late = vi.fn();
    void prepareOutput(slow.renderer, meshes(1), camera, new AbortController().signal, {
      timeoutMs: 500,
    }).then(late);
    await vi.advanceTimersByTimeAsync(700);
    expect(late).toHaveBeenCalledWith("timed-out");

    const abort = new AbortController();
    const cancelled = vi.fn();
    const other = fakeRenderer(Number.POSITIVE_INFINITY);
    void prepareOutput(other.renderer, meshes(1), camera, abort.signal).then(cancelled);
    await vi.advanceTimersByTimeAsync(50);
    abort.abort();
    await vi.advanceTimersByTimeAsync(50);
    expect(cancelled).toHaveBeenCalledWith("cancelled");
  });

  it("marks the output as held only between hold and release", () => {
    const { renderer } = fakeRenderer();
    expect(isOutputHeld(renderer)).toBe(false);
    setOutputHeld(renderer, true);
    expect(isOutputHeld(renderer)).toBe(true);
    setOutputHeld(renderer, false);
    expect(isOutputHeld(renderer)).toBe(false);
  });
});

describe("preparing on a live context", () => {
  const lostAndRestored = () => {
    const canvas = new EventTarget();
    const state = { lost: true };
    const restore = () => {
      state.lost = false;
      canvas.dispatchEvent(new Event("webglcontextrestored"));
    };
    return { canvas, restore, context: { isContextLost: () => state.lost } };
  };

  it("starts over when the context comes back", async () => {
    const { canvas, restore, context } = lostAndRestored();
    const prepare = vi.fn(async () => {
      if (context.isContextLost()) throw new TypeError("no shader");
    });
    const done = vi.fn();
    const signal = new AbortController().signal;
    const running = prepareOnLiveContext(context, canvas, signal, prepare).then(done);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(done).not.toHaveBeenCalled();
    restore();
    await running;
    expect(prepare).toHaveBeenCalledTimes(2);
  });

  it("stops waiting for the context when it is cancelled", async () => {
    const { canvas, context } = lostAndRestored();
    const abort = new AbortController();
    const prepare = vi.fn(async () => {});
    const running = prepareOnLiveContext(context, canvas, abort.signal, prepare);
    await new Promise((resolve) => setTimeout(resolve, 0));
    abort.abort();
    await running;
    expect(prepare).toHaveBeenCalledOnce();
  });

  it("reports a failure that has nothing to do with the context", async () => {
    const prepare = () => Promise.reject(new Error("bad material"));
    await expect(
      prepareOnLiveContext(
        { isContextLost: () => false },
        new EventTarget(),
        new AbortController().signal,
        prepare,
      ),
    ).rejects.toThrow("bad material");
  });
});
