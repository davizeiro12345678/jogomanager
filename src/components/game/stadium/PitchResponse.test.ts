import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import type { SimView } from "@/game/sim-contracts";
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
describe("sprint-mark GPU lifetime", () => {
  it("uploads a spawn once and fades it using aSpawnTime/uTime without touching buffers", () => {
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
    const player = { x: 3, z: 5, vx: 6, vz: 0 };
    const sim = {
      home: { clubId: "a" },
      away: { clubId: "b" },
      players: [player],
    } as unknown as SimView;
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      renderToStaticMarkup(createElement(PitchResponse, { sim, quality: "alta" }));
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
    const frame = () => {
      state.clock.elapsedTime += 0.05;
      observed.frames[0]!(state, 0.05);
    };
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

    const shader = {
      uniforms: {},
      vertexShader: "#include <common>\n#include <begin_vertex>",
      fragmentShader: "#include <common>\n#include <color_fragment>",
    } as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.vertexShader).toContain("uTime - aSpawnTime");
    expect(shader.fragmentShader).toContain("diffuseColor.a *= sprintFade");
    mesh.dispose();
    geometry.dispose();
    material.map?.dispose();
    material.dispose();
  });
});
