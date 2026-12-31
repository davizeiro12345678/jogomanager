import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import type { SimView } from "@/game/sim-contracts";
import { standShadeUniforms } from "@/game/stand-shade";
import { PitchResponse } from "./PitchResponse";
const observed = vi.hoisted(() => ({
  memos: [] as unknown[],
  refs: [] as { current: unknown }[],
  layouts: [] as (() => unknown)[],
  frames: [] as ((state: { clock: { elapsedTime: number } }, dt: number) => void)[],
}));
vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: (state: { clock: { elapsedTime: number } }, dt: number) => void) =>
    observed.frames.push(callback),
}));
vi.mock("@/components/game/runtime-budget-context", () => ({
  useRuntimeSceneBudget: () => ({ stage: 0 }),
}));
vi.mock("./pitch-contact", () => ({ createPitchContactSampler: () => () => null }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useMemo: (factory: () => unknown, deps: readonly unknown[]) => {
      const value = actual.useMemo(factory, deps);
      observed.memos.push(value);
      return value;
    },
    useRef: (initial: unknown) => {
      const value = actual.useRef(initial);
      observed.refs.push(value);
      return value;
    },
    useLayoutEffect: (callback: () => unknown) => observed.layouts.push(callback),
  };
});
beforeEach(() => {
  observed.memos.length = 0;
  observed.refs.length = 0;
  observed.layouts.length = 0;
  observed.frames.length = 0;
});
afterEach(() => vi.unstubAllGlobals());

/** Mounts the component without a renderer and drives its frame loop by hand. */
function mount(weather: { snow?: boolean; wet?: number; webgl2?: boolean } = {}) {
  const context = {
    clearRect() {},
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    beginPath() {},
    arc() {},
    fill() {},
  };
  const canvas = { width: 0, height: 0, getContext: () => context };
  vi.stubGlobal("document", { createElement: () => canvas });
  const player = { id: "p1", x: 3, z: 5, vx: 6, vz: 0, action: "run" };
  const ball = { x: 20, z: 5, vx: 0, vz: 0, height: 0.12 };
  const sim = {
    home: { clubId: "a" },
    away: { clubId: "b" },
    players: [player],
    ball,
    time: 0,
  } as unknown as SimView & { time: number };
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    renderToStaticMarkup(createElement(PitchResponse, { sim, quality: "alta", ...weather }));
  } finally {
    log.mockRestore();
  }
  const geometry = observed.memos.find(
    (value) => value instanceof THREE.BufferGeometry,
  ) as THREE.BufferGeometry;
  const material = observed.memos.find(
    (value) => value instanceof THREE.MeshLambertMaterial,
  ) as THREE.MeshLambertMaterial;
  const mesh = new THREE.InstancedMesh(geometry, material, 128);
  observed.refs[0]!.current = mesh;
  observed.layouts.forEach((layout) => layout());
  const state = { clock: { elapsedTime: 0 } };
  const frame = (playing = true) => {
    state.clock.elapsedTime += 0.05;
    sim.time += playing ? 0.05 : 0;
    observed.frames[0]!(state, 0.05);
  };
  const dispose = () => {
    mesh.dispose();
    geometry.dispose();
    material.map?.dispose();
    material.dispose();
  };
  /** Kind of every splash alive in the ring: 2 water, 2.3 turf, 3 powder. */
  const kinds = () =>
    Array.from({ length: 128 }, (_, i) => mesh.instanceColor!.getX(i)).filter((red) => red > 1.5);
  return { player, ball, sim, geometry, material, mesh, frame, dispose, kinds };
}

describe("sprint-mark GPU lifetime", () => {
  it("uploads a spawn once and fades it using aSpawnTime/uTime without touching buffers", () => {
    const { player, sim, geometry, material, mesh, frame, dispose } = mount();
    for (let index = 0; index < 4; index++) frame();
    const spawn = geometry.getAttribute("aSpawnTime");
    if (!(spawn instanceof THREE.BufferAttribute))
      throw new Error("expected contiguous spawn attribute");
    expect(spawn.getX(64)).toBeCloseTo(0.2);
    expect(mesh.count).toBe(128);
    player.vx = 0;
    const matrix = mesh.instanceMatrix.array.slice();
    const versions = [mesh.instanceMatrix.version, mesh.instanceColor!.version, spawn.version];
    for (let index = 0; index < 100; index++) frame();
    expect(mesh.instanceMatrix.array).toEqual(matrix);
    expect([mesh.instanceMatrix.version, mesh.instanceColor!.version, spawn.version]).toEqual(
      versions,
    );
    expect(mesh.count).toBe(0);

    // Seeking back in a replay erases every mark. The next sprint raises the
    // count again, so an old matrix left in the buffer would come back.
    player.vx = 6;
    Object.assign(sim, { time: 40 });
    for (let index = 0; index < 20; index++) frame();
    player.vx = 0;
    Object.assign(sim, { time: 5 });
    frame();
    expect(mesh.count).toBe(0);
    const visibleMarks = () => {
      const each = new THREE.Matrix4();
      let visible = 0;
      for (let index = 0; index < 128; index++) {
        mesh.getMatrixAt(index, each);
        if (each.elements[0] !== 0 || each.elements[2] !== 0) visible++;
      }
      return visible;
    };
    expect(visibleMarks()).toBe(0);
    player.vx = 6;
    for (let index = 0; index < 4; index++) frame();
    expect(mesh.count).toBe(128);
    expect(visibleMarks()).toBe(1);

    const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
    const shader = {
      uniforms: {},
      vertexShader,
      fragmentShader,
    } as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.vertexShader).toContain("uTime - aSpawnTime");
    expect(shader.vertexShader).toContain("gl_Position = projectionMatrix * mvPosition");
    expect(shader.fragmentShader).toContain("diffuseColor.a *= sprintFade");
    // Smaller than a few pixels, drops merge and fade: no speck may pass for the ball.
    expect(shader.fragmentShader).toContain("* min(1.0, 0.04 / size)");
    // A splash is drawn by its own formula: the scuff texture must not reach it.
    expect(shader.fragmentShader).toMatch(/if \(vSprayKind == 0\.0\) \{\s*#include <map_fragment>/);
    dispose();
  });

  it("sends the GPU every erased mark, although the empty mesh is hidden", () => {
    const { player, sim, geometry, mesh, frame, dispose } = mount();
    const spawn = geometry.getAttribute("aSpawnTime") as THREE.InstancedBufferAttribute;
    const attributes = [mesh.instanceMatrix, mesh.instanceColor!, spawn];
    const gpu = attributes.map((attribute) => ({
      data: attribute.array.slice(),
      version: attribute.version,
    }));
    // What the renderer does: hidden meshes wait, uploads consume their ranges.
    const draw = () => {
      if (!mesh.visible) return;
      attributes.forEach((attribute, index) => {
        const copy = gpu[index]!;
        if (copy.version === attribute.version) return;
        copy.version = attribute.version;
        const ranges = attribute.updateRanges.length
          ? attribute.updateRanges
          : [{ start: 0, count: attribute.array.length }];
        for (const { start, count } of ranges)
          copy.data.set(attribute.array.subarray(start, start + count), start);
        attribute.clearUpdateRanges();
      });
    };
    const play = (frames: number) => {
      for (let index = 0; index < frames; index++) {
        frame();
        draw();
      }
    };
    player.action = "slide";
    play(40);
    player.action = "run";
    sim.time = 90;
    play(1);
    expect(mesh.visible).toBe(false);
    play(4);
    expect(mesh.visible).toBe(true);
    attributes.forEach((attribute, index) =>
      expect(gpu[index]!.data, `attribute ${index}`).toEqual(attribute.array),
    );
    dispose();
  });
});

describe("what boots and the ball throw up", () => {
  const run = (frame: () => void, frames = 4) => {
    for (let i = 0; i < frames; i++) frame();
  };

  it("lifts nothing from dry turf until a tackle tears it", () => {
    const { player, frame, kinds, dispose } = mount();
    run(frame);
    expect(kinds()).toEqual([]);
    player.action = "slide";
    run(frame, 3);
    // One slide, one cloud of turf, however long the slide lasts.
    expect(kinds()).toHaveLength(1);
    expect(kinds()[0]).toBeCloseTo(2.3, 5);
    dispose();
  });

  it("throws water behind runners and the rolling ball, inside the same instances", () => {
    const { player, ball, mesh, frame, kinds, dispose } = mount({ wet: 0.9 });
    run(frame);
    expect(kinds()).toEqual([2]);
    ball.vx = 12;
    run(frame);
    expect(kinds()).toEqual([2, 2, 2]);
    // A ball in the air touches no water, and a standing player raises none.
    ball.height = 1.4;
    player.vx = 0;
    run(frame, 12);
    expect(kinds()).toHaveLength(3);
    run(frame, 200);
    expect(mesh.count).toBe(0);
    dispose();
  });

  it("leaves nothing while the match is paused", () => {
    const { mesh, frame, dispose } = mount({ snow: true });
    for (let index = 0; index < 20; index++) frame(false);
    expect(mesh.count).toBe(0);
    dispose();
  });

  it("keeps to flat marks on native WebGPU, which cannot run the splash shader", () => {
    const { player, mesh, frame, kinds, dispose } = mount({ wet: 0.9, webgl2: false });
    player.action = "slide";
    run(frame);
    expect(kinds()).toEqual([]);
    expect(mesh.count).toBe(128);
    dispose();
  });

  it("dims with the shade of the stands wherever its GLSL runs", () => {
    const keys = [true, false].map((webgl2) => {
      observed.memos.length = observed.refs.length = 0;
      observed.layouts.length = observed.frames.length = 0;
      const { material, dispose } = mount({ wet: 0.55, webgl2 });
      const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
      const shader = {
        uniforms: {} as Record<string, unknown>,
        vertexShader,
        fragmentShader,
      };
      material.onBeforeCompile(
        shader as unknown as THREE.WebGLProgramParametersWithUniforms,
        {} as THREE.WebGLRenderer,
      );
      const source = shader.fragmentShader;
      expect(source.split("standLight(shadeAt)")).toHaveLength(webgl2 ? 2 : 1);
      expect(source.split("float standLight(")).toHaveLength(webgl2 ? 2 : 1);
      expect(source).toContain("diffuseColor.a *= sprintFade");
      if (webgl2) {
        expect(shader.uniforms["standSun"]).toBe(standShadeUniforms.standSun);
        // A drop stands up by itself: the shade needs the place it stands at.
        expect(
          shader.vertexShader.indexOf("mvPosition = viewMatrix * vec4(foot, 1.0)"),
        ).toBeLessThan(shader.vertexShader.indexOf("vViewPosition = - mvPosition.xyz"));
      }
      const key = material.customProgramCacheKey();
      dispose();
      return key;
    });
    expect(keys[0]).not.toBe(keys[1]);
  });

  it("prints one boot per stride, left and right of the runner in turn", () => {
    const { player, ball, mesh, frame, kinds, dispose } = mount({ snow: true });
    player.vx = 4;
    // Four strides of 0.4 s; one every 0.2 s would push its forerunner out early.
    run(frame, 32);
    const sides: number[] = [];
    const at = new THREE.Matrix4();
    for (let index = 64; index < 128; index++) {
      mesh.getMatrixAt(index, at);
      if (at.elements[0] !== 0 || at.elements[2] !== 0) sides.push(at.elements[14] - player.z);
    }
    expect(sides).toHaveLength(4);
    for (const [index, side] of sides.entries())
      expect(side).toBeCloseTo(index % 2 ? 0.12 : -0.12, 5);
    // A jog lifts no powder, and a ball at rest draws no path.
    expect(ball.vx).toBe(0);
    expect(kinds()).toEqual([]);
    dispose();
  });

  it("draws the path of the ball in snow and keeps powder off a merely damp pitch", () => {
    const snowy = mount({ snow: true, wet: 0.25 });
    snowy.player.vx = 0;
    snowy.ball.vz = 8;
    run(snowy.frame);
    const path = new THREE.Matrix4();
    snowy.mesh.getMatrixAt(65, path);
    const size = new THREE.Vector3().setFromMatrixScale(path);
    // As long as the ball rolled between two marks, so the path has no gaps.
    expect(size.y).toBeGreaterThan(8 * 0.16);
    expect(size.x).toBeLessThan(0.4);
    expect(snowy.kinds()).toEqual([3]);
    snowy.dispose();
    observed.memos.length = observed.refs.length = 0;
    observed.layouts.length = observed.frames.length = 0;
    const damp = mount({ wet: 0.12 });
    run(damp.frame);
    expect(damp.kinds()).toEqual([]);
    damp.dispose();
  });
});
