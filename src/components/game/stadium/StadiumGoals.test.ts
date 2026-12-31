import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import type { SimView } from "@/game/sim-contracts";
import { type CapsuleSink, writeCapsule } from "@/game/athlete-capsules";
import { NET_ALPHA_TEST } from "@/game/goal-net-material";
import { FIELD_X } from "@/game/sim-rules";
import { castersOf, OVER_SHADOWS } from "../players/pitch-casters";
import type { PitchShadows } from "../players/pitch-shadows";
import { CornerFlags, Goal } from "./StadiumGoals";

const observed = vi.hoisted(() => ({
  memos: [] as unknown[],
  refs: [] as { current: unknown }[],
  layouts: [] as (() => unknown)[],
  effects: [] as (() => unknown)[],
  masks: [] as string[],
  scene: { userData: {} },
  frames: [] as ((state: { clock: { elapsedTime: number } }) => void)[],
}));
vi.mock("@react-three/fiber", () => ({
  useThree: (pick: (state: { scene: unknown }) => unknown) => pick({ scene: observed.scene }),
  useFrame: (callback: (state: { clock: { elapsedTime: number } }) => void) =>
    observed.frames.push(callback),
}));
vi.mock("@/game/textures/ktx2", async () => {
  const { Texture } = await import("three");
  const mask = new Texture();
  return {
    ktx2: (name: string) => {
      observed.masks.push(name);
      return mask;
    },
    onKtx2Ready: () => () => undefined,
  };
});
vi.mock("./GoalNet", () => ({ GoalNet: () => null }));
vi.mock("./StaticBatch", () => ({
  StaticBatch: ({ children }: { children: ReactNode }) => children,
}));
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
    useEffect: (callback: () => unknown) => observed.effects.push(callback),
  };
});
beforeEach(() => {
  observed.memos.length = 0;
  observed.refs.length = 0;
  observed.layouts.length = 0;
  observed.effects.length = 0;
  observed.masks.length = 0;
  observed.scene.userData = {};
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
function goal(webgl2: boolean, quality: "alta" | "media" = "alta") {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    const sim = { home: { primary: "#195db3" }, eventSeq: 0 } as SimView;
    return renderToStaticMarkup(createElement(Goal, { side: 1, quality, sim, webgl2 }));
  } finally {
    log.mockRestore();
  }
}
const netMaterial = () =>
  observed.memos.find(
    (value) => value instanceof THREE.MeshStandardMaterial,
  ) as THREE.MeshStandardMaterial;
it.each([
  [true, NET_ALPHA_TEST, 0.015],
  [false, 0.36, 0.045],
])("cuts the net out for its backend (webgl2=%s)", (webgl2, alphaTest, glow) => {
  goal(webgl2);
  const net = netMaterial();
  // Native nets have no cord shader: the soft mask alone would fog the goal.
  expect(net).toMatchObject({ alphaTest, emissiveIntensity: glow });
  expect((net as THREE.Material).customProgramCacheKey().includes("goal-net-cords")).toBe(webgl2);
  (net as THREE.Material).dispose();
});
it("draws the cords without downloading, painting or uploading a mask", () => {
  const createElementSpy = vi.fn(() => ({ getContext: () => null }));
  vi.stubGlobal("document", { createElement: createElementSpy });
  try {
    for (const quality of ["alta", "media"] as const) goal(true, quality);
    for (const effect of observed.effects) (effect() as (() => void) | undefined)?.();
    expect(observed.masks).toEqual([]);
    expect(createElementSpy).not.toHaveBeenCalled();
    // An empty map of version zero only switches the UVs of the mesh on.
    expect(netMaterial().alphaMap).toMatchObject({ version: 0, image: null });
    observed.memos.length = 0;
    // The standard material of the native backend still needs its picture.
    goal(false, "alta");
    expect(observed.masks).toEqual(["netMask"]);
    expect(netMaterial().alphaMap!.version).toBeGreaterThan(0);
    goal(false, "media");
    expect(createElementSpy).toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
it("casts two posts and a bar on the pitch, wherever the struck frame stands", () => {
  const markup = goal(true);
  const frame = new THREE.Group();
  frame.position.set(FIELD_X + 0.07, 0, -0.06);
  frame.updateMatrixWorld();
  const releases = observed.effects.map((effect) => effect() as (() => void) | undefined);
  const casters = castersOf(observed.scene as THREE.Scene);
  const drawn: number[][] = [];
  const sink: CapsuleSink = {
    capsule: (...segment) => {
      const ends = new Float32Array(8);
      writeCapsule(ends, 0, segment);
      drawn.push([...ends].map((value) => Math.round(value * 100) / 100));
    },
  };
  const cast = () => casters.forEach((caster) => caster(sink as PitchShadows));
  // Before the frame is mounted there is nothing to follow.
  cast();
  expect(drawn).toEqual([]);
  observed.refs[0]!.current = frame;
  cast();
  const x = Math.round((FIELD_X + 0.07) * 100) / 100;
  expect(drawn).toEqual([
    [x, 0, -3.72, 0.06, x, 2.44, -3.72, 0.06],
    [x, 0, 3.6, 0.06, x, 2.44, 3.6, 0.06],
    [x, 2.44, -3.72, 0.06, x, 2.44, 3.6, 0.06],
  ]);
  releases.forEach((release) => release?.());
  expect(casters.size).toBe(0);
  // Every part of the frame, and only the frame, is drawn after the shadow sheet.
  const parts = markup.match(/<mesh\b[^>]*>/g)!;
  expect(parts.filter((part) => part.includes(`renderOrder="${OVER_SHADOWS}"`))).toHaveLength(6);
  expect(parts).toHaveLength(7);
});
