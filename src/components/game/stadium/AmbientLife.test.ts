import { beforeEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as THREE from "three";
import { AmbientLife } from "./AmbientLife";

const observed = vi.hoisted(() => ({
  memos: [] as unknown[],
  frames: [] as ((state: { clock: { elapsedTime: number } }) => void)[],
}));
vi.mock("@react-three/fiber", () => ({
  useThree: () => ({ isWebGLRenderer: true }),
  useFrame: (callback: (state: { clock: { elapsedTime: number } }) => void) =>
    observed.frames.push(callback),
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
  };
});
beforeEach(() => {
  observed.memos.length = 0;
  observed.frames.length = 0;
});
type Data = {
  birds: THREE.InstancedMesh;
  papers: THREE.InstancedMesh;
  moths: THREE.Points;
  materials: THREE.Material[];
  geometries: THREE.BufferGeometry[];
  uTime: { value: number };
};
function mount() {
  const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
  try {
    renderToStaticMarkup(createElement(AmbientLife, { time: "noite" }));
  } finally {
    log.mockRestore();
  }
  return observed.memos.find(
    (value) => value && typeof value === "object" && "birds" in value,
  ) as Data;
}
function dispose(data: Data) {
  data.birds.dispose();
  data.papers.dispose();
  data.geometries.forEach((geometry) => geometry.dispose());
  data.materials.forEach((material) => material.dispose());
}
describe("ambient GPU motion", () => {
  it("updates only uTime during 180 frames, never matrices or moth positions", () => {
    const data = mount();
    const birdMatrix = data.birds.instanceMatrix.array.slice();
    const paperMatrix = data.papers.instanceMatrix.array.slice();
    const mothPosition = data.moths.geometry.getAttribute("position");
    if (!(mothPosition instanceof THREE.BufferAttribute))
      throw new Error("expected non-interleaved moth buffer");
    const initialMoths = mothPosition.array.slice();
    const versions = [
      data.birds.instanceMatrix.version,
      data.papers.instanceMatrix.version,
      mothPosition.version,
    ];
    for (let index = 0; index < 180; index++)
      observed.frames[0]!({ clock: { elapsedTime: index / 60 } });
    expect(data.uTime.value).toBe(179 / 60);
    expect(data.birds.instanceMatrix.array).toEqual(birdMatrix);
    expect(data.papers.instanceMatrix.array).toEqual(paperMatrix);
    expect(mothPosition.array).toEqual(initialMoths);
    expect([
      data.birds.instanceMatrix.version,
      data.papers.instanceMatrix.version,
      mothPosition.version,
    ]).toEqual(versions);
    expect(data.birds.count).toBe(7);
    expect(data.papers.count).toBe(22);
    expect(mothPosition.count).toBe(64);
    dispose(data);
  });
  it("injects render-clock orbits into all three existing material programs", () => {
    const data = mount();
    for (const material of data.materials) {
      const shader = {
        uniforms: {},
        vertexShader: "#include <common>\n#include <begin_vertex>",
        fragmentShader: "",
      } as THREE.WebGLProgramParametersWithUniforms;
      material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
      expect(shader.uniforms["uTime"]).toBe(data.uTime);
      expect(shader.vertexShader).toContain("attribute vec4 ambientSeed");
      expect(shader.vertexShader).toContain("transformed");
      expect(material.customProgramCacheKey()).toContain("ambient-gpu-v6:");
    }
    dispose(data);
  });
});
