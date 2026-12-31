import { act, createRoot, extend } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { createElement, type ComponentType, type ReactNode } from "react";
import * as THREE from "three";
import { afterEach, expect, it, vi } from "vitest";

import { LightboxEnvironment } from "./LightboxEnvironment";

type Props = { children: ReactNode; resolution?: number; environmentIntensity?: number };

/** Mounts it, changes a lightbox, unmounts it, and writes down what the scene and the GPU saw. */
async function run(component: ComponentType<Props>) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  extend(THREE as never);
  const captures: { lightboxes: number; background: string; size: number; near: number }[] = [];
  vi.spyOn(THREE.CubeCamera.prototype, "update").mockImplementation(function (
    this: THREE.CubeCamera,
    _gl,
    captured,
  ) {
    captures.push({
      lightboxes: captured.children.filter((child) => child instanceof THREE.Mesh).length,
      background: ((captured as THREE.Scene).background as THREE.Color).getHexString(),
      size: this.renderTarget.width,
      near: (this.children[0] as THREE.PerspectiveCamera).near,
    });
  });
  const gl = {
    domElement: new EventTarget(),
    autoClear: false,
    render() {},
    setPixelRatio() {},
    setSize() {},
  };
  const scene = new THREE.Scene();
  const root = createRoot(new EventTarget() as never);
  const draw = (sky: string, boxes: number) =>
    act(async () =>
      root.render(
        createElement(component, {
          resolution: 96,
          environmentIntensity: 0.7,
          children: [
            createElement("color", { key: "sky", attach: "background", args: [sky] }),
            ...Array.from({ length: boxes }, (_, index) => createElement("mesh", { key: index })),
          ],
        }),
      ),
    );
  const state = () => ({
    captures: captures.length,
    lit: scene.environment?.mapping === THREE.CubeReflectionMapping,
    halfFloat: scene.environment?.type === THREE.HalfFloatType,
    intensity: scene.environmentIntensity,
    background: scene.background,
    autoClear: gl.autoClear,
  });
  await act(async () => {
    await root.configure({ gl: gl as never, scene, frameloop: "never" });
  });
  await draw("#8fbfe8", 3);
  const mounted = state();
  const target = scene.environment;
  await draw("#050a14", 2);
  const changed = { ...state(), sameTarget: scene.environment === target };
  let disposed = 0;
  scene.environment?.addEventListener("dispose", () => disposed++);
  await act(async () => root.render(null));
  return { captures, mounted, changed, unmounted: { ...state(), disposed } };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("lights the scene exactly like the drei component it replaces", async () => {
  const ours = await run(LightboxEnvironment);
  vi.restoreAllMocks();
  const drei = await run(((props: Props) =>
    createElement(Environment, { ...props, frames: 1 })) as ComponentType<Props>);
  expect(ours).toEqual(drei);
  expect(ours.captures).toEqual([
    { lightboxes: 3, background: "8fbfe8", size: 96, near: 0.1 },
    { lightboxes: 2, background: "050a14", size: 96, near: 0.1 },
  ]);
  expect(ours.mounted).toMatchObject({ lit: true, halfFloat: true, intensity: 0.7 });
  expect(ours.unmounted).toMatchObject({ lit: false, intensity: 1 });
});
