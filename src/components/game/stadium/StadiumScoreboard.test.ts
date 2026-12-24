import { afterEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import type { SimView } from "@/game/sim-contracts";
import { Scoreboard } from "./StadiumScoreboard";
const observed = vi.hoisted(() => ({
  memos: [] as unknown[],
  frames: [] as ((state: { clock: { elapsedTime: number } }) => void)[],
}));
vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: (state: { clock: { elapsedTime: number } }) => void) =>
    observed.frames.push(callback),
}));
vi.mock("./StaticBatch", () => ({ StaticBatch: () => null }));
vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useMemo: (factory: () => unknown, deps: readonly unknown[]) => {
      const value = actual.useMemo(factory, deps);
      observed.memos.push(value);
      return value;
    },
  };
});
afterEach(() => vi.unstubAllGlobals());
it("animates a continuing goal flash without rerasterizing the scoreboard atlas", () => {
  observed.memos.length = 0;
  observed.frames.length = 0;
  const context = {
    clearRect: vi.fn(),
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    beginPath() {},
    roundRect() {},
    fill() {},
    stroke() {},
    fillText() {},
  };
  const canvas = { width: 0, height: 0, getContext: () => context };
  vi.stubGlobal("document", { createElement: () => canvas, documentElement: { dataset: {} } });
  const stats = { possessionTicks: 100, shots: 2, goals: 1 };
  const sim = {
    home: { primary: "#123456", short: "H" },
    away: { primary: "#654321", short: "A" },
    stats: { home: { ...stats }, away: { ...stats } },
    minute: () => 30,
  } as unknown as SimView;
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    renderToStaticMarkup(
      createElement(Scoreboard, { sim, replay: false, goalPulse: { current: 0.9 } }),
    );
  } finally {
    log.mockRestore();
  }
  const board = observed.memos.find(
    (value) => value && typeof value === "object" && "canvas" in value,
  ) as { texture: THREE.Texture };
  const material = observed.memos.find(
    (value) => value instanceof THREE.MeshBasicMaterial,
  ) as THREE.MeshBasicMaterial;
  const state = { clock: { elapsedTime: 0 } };
  for (let index = 0; index < 12; index++) {
    state.clock.elapsedTime += 1 / 60;
    observed.frames[0]!(state);
  }
  expect(context.clearRect).toHaveBeenCalledTimes(1);
  const version = board.texture.version;
  for (let index = 0; index < 240; index++) {
    state.clock.elapsedTime += 1 / 60;
    observed.frames[0]!(state);
  }
  expect(context.clearRect).toHaveBeenCalledTimes(1);
  expect(board.texture.version).toBe(version);
  const shader = {
    uniforms: {},
    vertexShader: "",
    fragmentShader: "#include <common>\n#include <opaque_fragment>",
  } as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  expect(shader.uniforms["goalFlash"]).toBeDefined();
  expect(shader.fragmentShader).toContain("outgoingLight +=");
  material.dispose();
  board.texture.dispose();
});
