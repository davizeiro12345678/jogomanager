import { act, createRoot, extend } from "@react-three/fiber";
import { createElement } from "react";
import * as THREE from "three";
import { expect, it, vi } from "vitest";
import { PUDDLE_COUNT } from "@/game/puddle-instance-data";
import { Puddles } from "./Puddles";

it("draws WebGPU puddles without shader hooks and releases them", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  extend({ InstancedMesh: THREE.InstancedMesh });
  const root = createRoot(new EventTarget());
  const gl = {
    domElement: new EventTarget(),
    render() {},
    setPixelRatio() {},
    setSize() {},
  };
  let mesh!: THREE.InstancedMesh;
  await act(async () => {
    await root.configure({ gl, frameloop: "never" });
    const store = root.render(createElement(Puddles, { wet: 1, night: true }));
    await vi.waitFor(() => expect(store.getState().scene.children).toHaveLength(1));
    mesh = store.getState().scene.children[0] as THREE.InstancedMesh;
  });
  const material = mesh.material as THREE.MeshPhysicalMaterial;
  expect(mesh.count).toBe(PUDDLE_COUNT);
  // That renderer ignores GLSL hooks, so the look must come from the material.
  expect(material).toBeInstanceOf(THREE.MeshPhysicalMaterial);
  expect(material.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
  expect(material.alphaMap).toBeInstanceOf(THREE.DataTexture);
  expect(material.transparent).toBe(true);
  expect(material.depthWrite).toBe(false);
  expect(material.opacity).toBeGreaterThan(0.05);
  const released = vi.fn();
  material.addEventListener("dispose", released);
  material.alphaMap!.addEventListener("dispose", released);
  mesh.geometry.addEventListener("dispose", released);
  await act(async () => root.unmount());
  expect(released).toHaveBeenCalledTimes(3);
  vi.unstubAllGlobals();
});
