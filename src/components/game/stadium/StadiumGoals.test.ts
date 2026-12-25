import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import type { SimView } from "@/game/sim-contracts";
import { NET_ALPHA_TEST } from "@/game/goal-net-material";
import { CornerFlags, Goal } from "./StadiumGoals";

const observed = vi.hoisted(() => ({
  memos: [] as unknown[],
  refs: [] as { current: unknown }[],
  layouts: [] as (() => unknown)[],
  frames: [] as ((state: { clock: { elapsedTime: number } }) => void)[],
}));
vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: (state: { clock: { elapsedTime: number } }) => void) =>
    observed.frames.push(callback),
}));
vi.mock("@/game/textures/ktx2", async () => {
  const { Texture } = await import("three");
  const mask = new Texture();
  return { ktx2: () => mask, onKtx2Ready: () => () => undefined };
});
vi.mock("./GoalNet", () => ({ GoalNet: () => null }));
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
function fixture() {
  const sim = {
    home: { primary: "#195db3" },
    wind: { strength01: 0.8, x: 0.6, z: 0.4 },
  } as SimView;
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    renderToStaticMarkup(createElement(CornerFlags, { sim, webgl2: true }));
  } finally {
    log.mockRestore();
  }
  const geometries = observed.memos.filter(
    (value) => value instanceof THREE.BufferGeometry,
  ) as THREE.BufferGeometry[];
  const materials = observed.memos.filter(
    (value) => value instanceof THREE.MeshStandardMaterial,
  ) as THREE.MeshStandardMaterial[];
  const meshes = geometries.map(
    (geometry, index) => new THREE.InstancedMesh(geometry, materials[index], 4),
  );
  observed.refs[0]!.current = meshes[0];
  observed.refs[1]!.current = meshes[1];
  observed.layouts.forEach((layout) => layout());
  return {
    meshes,
    materials,
    geometries,
    dispose: () => {
      meshes.forEach((mesh) => mesh.dispose());
      materials.forEach((material) => material.dispose());
      geometries.forEach((geometry) => geometry.dispose());
    },
  };
}
describe("corner flag GPU updates", () => {
  it("keeps four pole/cloth matrices unchanged while uniforms drive wind", () => {
    const { meshes, dispose } = fixture();
    const versions = meshes.map((mesh) => mesh.instanceMatrix.version);
    const snapshots = meshes.map((mesh) => mesh.instanceMatrix.array.slice());
    for (let index = 0; index < 120; index++)
      observed.frames[0]!({ clock: { elapsedTime: index / 60 } });
    expect(meshes.map((mesh) => mesh.instanceMatrix.version)).toEqual(versions);
    meshes.forEach((mesh, index) => {
      expect(mesh.instanceMatrix.array).toEqual(snapshots[index]);
      expect(mesh.count).toBe(4);
      expect(mesh.instanceMatrix.usage).toBe(THREE.StaticDrawUsage);
    });
    dispose();
  });
  it("rotates normals with GPU sway and shades the club-coloured cloth with UV checks", () => {
    const { materials, dispose } = fixture();
    const shaders = materials.map((material) => {
      const shader = {
        uniforms: {},
        vertexShader: "#include <common>\n#include <beginnormal_vertex>\n#include <begin_vertex>",
        fragmentShader: "#include <common>\n#include <color_fragment>",
      } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      return shader;
    });
    for (const shader of shaders) {
      expect(shader.vertexShader).toContain("objectNormal.xz");
      expect(shader.vertexShader).toContain("transformed.xz");
      expect(shader.uniforms["uTime"]).toBeDefined();
      expect(shader.uniforms["uYaw"]).toBeDefined();
    }
    expect(materials[1]!.color.getHexString()).toBe("195db3");
    expect(shaders[1]!.fragmentShader).toContain("floor(cornerUv.x * 4.0)");
    dispose();
  });
});
it.each([
  [true, NET_ALPHA_TEST, 0.015],
  [false, 0.36, 0.045],
])("cuts the net out for its backend (webgl2=%s)", (webgl2, alphaTest, glow) => {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    const sim = { home: { primary: "#195db3" }, eventSeq: 0 } as SimView;
    renderToStaticMarkup(createElement(Goal, { side: 1, quality: "alta", sim, webgl2 }));
  } finally {
    log.mockRestore();
  }
  const net = observed.memos.find((value) => value instanceof THREE.MeshStandardMaterial);
  // Native nets have no cord shader: the soft mask alone would fog the goal.
  expect(net).toMatchObject({ alphaTest, emissiveIntensity: glow });
  expect((net as THREE.Material).customProgramCacheKey().includes("goal-net-cords")).toBe(webgl2);
  (net as THREE.Material).dispose();
});
