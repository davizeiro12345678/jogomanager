import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { CrowdLod } from "./CrowdLod";

const observed = vi.hoisted(() => ({
  memos: [] as unknown[],
  refs: [] as { current: unknown }[],
  frames: [] as ((state: unknown, dt: number) => void)[],
  state: null as unknown,
  selected: { indices: new Uint32Array(), tiers: new Uint8Array() },
  thresholds: null as { detailedPixels: number; meshPixels: number } | null,
}));
vi.mock("@react-three/fiber", () => ({
  useFrame: (callback: (state: unknown, dt: number) => void) => observed.frames.push(callback),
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
    useState: () => [observed.state, () => undefined],
  };
});
vi.mock("@/game/wasm/crowd-visibility", () => ({
  CrowdFallbackBuffers: class {},
  createCrowdVisibilityLayout: () => ({}),
  selectCrowdFallback: (input: { detailedPixels: number; meshPixels: number }) => {
    observed.thresholds = input;
    return observed.selected;
  },
}));
vi.mock("@/game/runtime-scene-budget", () => ({
  resolveRuntimeSceneBudget: () => ({ crowdInstances: 5120 }),
}));
beforeEach(() => {
  observed.memos.length = 0;
  observed.refs.length = 0;
  observed.frames.length = 0;
  observed.thresholds = null;
});
type Data = {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  card: THREE.Texture;
  uniforms: {
    crowdPulse: { value: number };
    crowdAgitation: { value: number };
    crowdOla: { value: THREE.Vector4 };
  };
};
function select(indices: number[], tier = 1) {
  observed.selected = {
    indices: Uint32Array.from(indices),
    tiers: new Uint8Array(indices.length).fill(tier),
  };
}
function fixture() {
  const crowd = {
    positions: Array.from({ length: 4100 }, (_, index) => new THREE.Vector3(index, 4, 0)),
    colors: [] as THREE.Color[],
    skins: [] as THREE.Color[],
  };
  const matrices = new Float32Array(4100 * 16);
  for (let seat = 0; seat < 4100; seat++)
    new THREE.Matrix4().makeTranslation(seat, 4, 0).toArray(matrices, seat * 16);
  observed.state = {
    crowd,
    buffers: {
      matrices,
      colors: new Float32Array(4100 * 3).fill(0.5),
      skins: new Float32Array(4100 * 3).fill(0.6),
      styles: new Float32Array(4100 * 2).fill(0.2),
    },
  };
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    renderToStaticMarkup(
      createElement(CrowdLod, {
        crowd,
        pulse: { current: 0 },
        budget: {
          tier: "alta",
          stage: 0,
          crowdInstances: 5120,
          crowdVisibleTiles: 36,
          crowdUpdateSeconds: 0.25,
        },
      }),
    );
  } finally {
    log.mockRestore();
  }
  const data = observed.memos.find(
    (value) => value && typeof value === "object" && "geometries" in value,
  ) as Data;
  const meshes = data.geometries.map(
    (geometry, tier) => new THREE.InstancedMesh(geometry, data.materials[tier], 5120),
  );
  observed.refs[0]!.current = meshes;
  const state = {
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    clock: { elapsedTime: 0 },
    size: { height: 1080 },
  };
  const frame = () => {
    state.clock.elapsedTime += 0.3;
    observed.frames[0]!(state, 0.3);
  };
  const dispose = () => {
    meshes.forEach((mesh) => mesh.dispose());
    data.geometries.forEach((geometry) => geometry.dispose());
    data.materials.forEach((material) => material.dispose());
    data.card.dispose();
  };
  return { data, meshes, state, frame, dispose };
}
describe("persistent crowd slots", () => {
  it("removes one of 4000 seats with one slot upload and ignores order-only changes", () => {
    select(Array.from({ length: 4000 }, (_, index) => index));
    const { meshes, frame, dispose } = fixture();
    const mesh = meshes[1]!;
    frame();
    expect(mesh.count).toBe(4000);
    const initialVersion = mesh.instanceMatrix.version;
    select(Array.from({ length: 3999 }, (_, index) => 3999 - index));
    frame();
    expect(mesh.count).toBe(3999);
    expect(mesh.instanceMatrix.version).toBe(initialVersion + 1);
    expect(mesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 16 }]);
    expect(mesh.instanceMatrix.array[12]).toBe(3999);
    expect(mesh.instanceMatrix.array[16 + 12]).toBe(1);
    select(Array.from({ length: 3999 }, (_, index) => index + 1));
    frame();
    expect(mesh.instanceMatrix.version).toBe(initialVersion + 1);
    select([...Array.from({ length: 3999 }, (_, index) => index + 1), 4000]);
    frame();
    expect(mesh.count).toBe(4000);
    expect(mesh.instanceMatrix.updateRanges).toEqual([{ start: 3999 * 16, count: 16 }]);
    dispose();
  });
  it("allocates the shirts with the mesh, so nobody sitting down builds a new program", () => {
    select([]);
    const { meshes, dispose } = fixture();
    const attach = observed.memos.find(
      (value) => Array.isArray(value) && typeof value[0] === "function",
    ) as ((mesh: THREE.InstancedMesh) => void)[];
    expect(attach).toHaveLength(3);
    meshes.forEach((mesh, tier) => {
      expect(mesh.instanceColor).toBeNull();
      attach[tier]!(mesh);
      expect(mesh.instanceColor!.count).toBe(5120);
    });
    dispose();
  });
  it("caps detailed spectators and connects chance/protest uniforms and the stand light without extra draws", () => {
    select(
      Array.from({ length: 500 }, (_, index) => index),
      0,
    );
    const { data, meshes, state, frame, dispose } = fixture();
    state.scene.userData["crowdReactionState"] = {
      reaction: { current: { mood: "chance", intensity: 0.6 } },
    };
    // The stand rises over a few frames instead of snapping to the mood.
    for (let i = 0; i < 4; i++) frame();
    expect(meshes[0]!.count).toBe(384);
    expect(meshes[1]!.count).toBe(116);
    expect(observed.thresholds).toMatchObject({ detailedPixels: 68, meshPixels: 38 });
    expect(data.uniforms.crowdPulse.value).toBeCloseTo(0.48);
    state.scene.userData["crowdReactionState"] = {
      reaction: { current: { mood: "protest", intensity: 0.7 } },
    };
    frame();
    expect(data.uniforms.crowdAgitation.value).toBeCloseTo(0.7);
    // A goal of the visitors lifts their corner and leaves the home stands down.
    state.scene.userData["crowdReactionState"] = {
      reaction: { current: { mood: "erupt", intensity: 1, side: "away" } },
      ola: { x: 2, y: 1 },
      still: true,
    };
    for (let i = 0; i < 4; i++) frame();
    const [angle, ola, motion, visitors] = data.uniforms.crowdOla.value.toArray();
    expect([angle, ola, motion]).toEqual([2, 0, 0.15]);
    expect(visitors).toBeCloseTo(1);
    expect(data.materials[1]).toBeInstanceOf(THREE.MeshLambertMaterial);
    const shader = {
      uniforms: {},
      vertexShader: "#include <common>\n#include <begin_vertex>\n#include <color_vertex>",
      fragmentShader:
        "#include <common>\n#include <lights_fragment_end>\n#include <opaque_fragment>\n#include <fog_fragment>",
    } as THREE.WebGLProgramParametersWithUniforms;
    data.materials[2]!.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.fragmentShader).toContain("phoneSeat");
    expect(shader.fragmentShader).toContain("directDiffuse *= vStandLight.x");
    expect(shader.vertexShader).toContain("vStandLight = standLight(instanceMatrix[3].xyz)");
    expect(shader.uniforms).toHaveProperty("standRoof");
    expect(shader.fragmentShader).toContain("#include <fog_fragment>");
    expect(meshes).toHaveLength(3);
    dispose();
  });
});
