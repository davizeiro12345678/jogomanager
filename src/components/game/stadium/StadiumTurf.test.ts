import { act, createRoot, extend } from "@react-three/fiber";
import { createElement, Fragment } from "react";
import {
  type Texture,
  CircleGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from "three";
import { expect, it, vi } from "vitest";
import type { SimView } from "@/game/sim-contracts";
import { sunwardEdge } from "@/game/stadium-structure";
import { Pitch } from "./StadiumTurf";
import { retainTurfTile } from "./textures/turf-tile";

vi.mock("./GrassChunks", () => ({ GrassChunks: () => null }));
vi.mock("./StadiumGoals", () => ({
  Goal: ({ webgl2 }: { webgl2?: boolean }) =>
    createElement("group", { name: webgl2 === false ? "native-goal" : "glsl-goal" }),
  CornerFlags: () => null,
}));
vi.mock("./Puddles", () => ({ Puddles: () => createElement("group", { name: "puddles" }) }));

it("keeps procedural turf detail through preset promotion and releases it at the last downgrade", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  extend({
    CircleGeometry,
    Group,
    InstancedMesh,
    Mesh,
    MeshBasicMaterial,
    MeshStandardMaterial,
    PlaneGeometry,
  });
  const root = createRoot(new EventTarget());
  const sim = { home: { clubId: "test-home" }, minute: () => 0 } as unknown as SimView;
  const presentation = {
    lightVector: [52, 47, 68] as const,
    sunEdge: sunwardEdge(5, true),
    shadeStrength: 0.36,
  };
  const pitches = (quality: "baixa" | "media", second = false) =>
    createElement(
      Fragment,
      null,
      createElement(Pitch, {
        key: "first",
        quality,
        sim,
        wet: 0,
        mow: "stripes",
        webgl2: true,
        ...presentation,
      }),
      second
        ? createElement(Pitch, {
            key: "second",
            quality: "media",
            sim,
            wet: 0,
            mow: "stripes",
            webgl2: true,
            ...presentation,
          })
        : null,
    );
  const gl = {
    domElement: new EventTarget(),
    render() {},
    setPixelRatio() {},
    setSize() {},
  };

  try {
    await act(async () => {
      await root.configure({ gl, frameloop: "never" });
      root.render(pitches("baixa"));
    });
    await act(async () => {
      root.render(pitches("media"));
    });
    // The sward tile replaced the baked normal map as the shared turf detail.
    let tile: Texture | undefined;
    const release = retainTurfTile((texture) => {
      tile = texture;
    });
    await vi.waitFor(() => expect(tile).toBeDefined(), { timeout: 10_000 });
    release();
    const dispose = vi.spyOn(tile!, "dispose");
    await act(async () => {
      root.render(pitches("media", true));
    });
    await act(async () => {
      root.render(pitches("media"));
    });
    expect(dispose).not.toHaveBeenCalled();
    await act(async () => {
      root.render(pitches("baixa"));
    });
    expect(dispose).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});

it.each([
  [true, 0],
  [false, 1],
])("draws a separate puddle layer only without WebGL2 (webgl2=%s)", async (webgl2, layers) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  extend({ Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry });
  const root = createRoot(new EventTarget());
  const gl = { domElement: new EventTarget(), render() {}, setPixelRatio() {}, setSize() {} };
  try {
    await act(async () => {
      await root.configure({ gl, frameloop: "never" });
      const store = root.render(
        createElement(Pitch, {
          quality: "media",
          sim: { home: { clubId: "test-home" }, minute: () => 0 } as unknown as SimView,
          wet: 1,
          mow: "stripes",
          webgl2,
          lightVector: [52, 47, 68],
          sunEdge: sunwardEdge(5, true),
          shadeStrength: 0,
        }),
      );
      await vi.waitFor(() => expect(store.getState().scene.children.length).toBeGreaterThan(0));
      const { scene } = store.getState();
      expect(scene.getObjectsByProperty("name", "puddles")).toHaveLength(layers);
      // Nets lit by GLSL need the settings made for it, and native ones theirs.
      expect(scene.getObjectsByProperty("name", "glsl-goal")).toHaveLength(webgl2 ? 2 : 0);
      expect(scene.getObjectsByProperty("name", "native-goal")).toHaveLength(webgl2 ? 0 : 2);
    });
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
