import { act, createRoot, extend } from "@react-three/fiber";
import { createElement, Fragment } from "react";
import {
  CircleGeometry,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  ShaderLib,
  Texture,
  Vector3,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from "three";
import { expect, it, vi } from "vitest";
import type { SimView } from "@/game/sim-contracts";
import { pitchSurfaceUniforms } from "@/game/pitch-material";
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

const fakeRenderer = () => ({
  domElement: new EventTarget(),
  render() {},
  setPixelRatio() {},
  setSize() {},
  getRenderTarget: () => null,
  setRenderTarget() {},
  readRenderTargetPixels() {},
});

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
  const gl = fakeRenderer();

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

it("draws the field of the low preset again after a lost context and frees every one", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  extend({ Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry });
  const root = createRoot(new EventTarget());
  const gl = fakeRenderer();
  const dispose = vi.spyOn(Texture.prototype, "dispose");
  const freed = () =>
    (dispose.mock.contexts as Texture[]).filter((texture) => texture.name === "turf-field");
  const sim = { home: { clubId: "test-home" }, minute: () => 0 } as unknown as SimView;
  let store: ReturnType<typeof root.render>;
  const show = async (quality: "baixa" | "media") => {
    let field: Texture | null = null;
    await act(async () => {
      store = root.render(
        createElement(Pitch, {
          quality,
          sim,
          wet: 0,
          mow: "stripes",
          webgl2: true,
          lightVector: [52, 47, 68],
          sunEdge: sunwardEdge(5, true),
          shadeStrength: 0,
        }),
      );
    });
    store!.getState().scene.traverse((object) => {
      const uniforms = object instanceof Mesh && pitchSurfaceUniforms(object.material);
      if (uniforms) field = uniforms.turfField.value;
    });
    return field;
  };
  const restore = () => gl.domElement.dispatchEvent(new Event("webglcontextrestored"));
  try {
    await act(async () => root.configure({ gl, frameloop: "never" }));
    const first = await show("baixa");
    expect(first).toBeInstanceOf(Texture);
    expect(freed()).toHaveLength(0);
    restore();
    expect(freed()).toEqual([first]);
    const second = await show("baixa");
    expect(second).toBeInstanceOf(Texture);
    expect(second).not.toBe(first);
    // The other presets work the pitch out for every pixel and keep no field.
    expect(await show("media")).toBeNull();
    expect(freed()).toEqual([first, second]);
    restore();
    expect(freed()).toHaveLength(2);
  } finally {
    await act(async () => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});

/** The ground around the pitch, as `Pitch` builds it. */
async function surround(webgl2: boolean, night: boolean) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  extend({ Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry });
  const root = createRoot(new EventTarget());
  let ground: Mesh<PlaneGeometry, MeshStandardMaterial> | undefined;
  let turf: Mesh | undefined;
  try {
    await act(async () => {
      await root.configure({ gl: fakeRenderer(), frameloop: "never" });
      const store = root.render(
        createElement(Pitch, {
          quality: "media",
          sim: { home: { clubId: "test-home" }, minute: () => 0 } as unknown as SimView,
          wet: 0,
          mow: "stripes",
          webgl2,
          night,
          lightVector: [52, 47, 68],
          sunEdge: sunwardEdge(5, true),
          shadeStrength: 0,
        }),
      );
      await vi.waitFor(() => expect(store.getState().scene.children.length).toBeGreaterThan(0));
      store.getState().scene.traverse((object) => {
        if (object instanceof Mesh && object.position.y === -0.04) ground = object as typeof ground;
        if (
          object instanceof Mesh &&
          (object.material as MeshStandardMaterial).userData["pitchUniforms"]
        )
          turf = object;
      });
    });
    const { geometry, material } = ground!;
    const shader = { ...ShaderLib.standard, uniforms: {} };
    material.onBeforeCompile(
      shader as unknown as WebGLProgramParametersWithUniforms,
      {} as WebGLRenderer,
    );
    return {
      corners: geometry.getAttribute("position").count,
      order: [turf!.renderOrder, ground!.renderOrder],
      painted: geometry.hasAttribute("color") && material.vertexColors,
      tint: new Vector3(material.color.r, material.color.g, material.color.b),
      source: shader.fragmentShader,
    };
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
}

it.each([false, true])(
  "lays grass and concrete around the pitch that neither frame it in black nor outshine it (night=%s)",
  async (night) => {
    const { corners, painted, tint, source } = await surround(true, night);
    expect([corners, painted]).toEqual([4, false]);
    const [grass, concrete, drain] = [...source.matchAll(/vec3\((0\.0\d+), (0\.\d+), (0\.0\d+)\)/g)]
      .slice(0, 3)
      .map((found) => new Vector3(...(found.slice(1).map(Number) as [number, number, number])));
    const luminance = (colour: Vector3) => colour.dot(new Vector3(0.2126, 0.7152, 0.0722));
    // The sward of turfColour, before the light of the place.
    const turf = luminance(new Vector3(0.0375 * 1.06, 0.1395 * 0.98, 0.0278 * 0.6));
    for (const ground of [grass!, concrete!]) {
      const share = luminance(ground.clone().multiply(tint)) / turf;
      expect(share).toBeGreaterThan(night ? 0.4 : 0.55);
      expect(share).toBeLessThan(0.75);
      expect(luminance(drain!)).toBeLessThan(luminance(ground) / 2);
    }
    // Green ends about a metre out: more of it would read as pitch.
    const numbers = (pattern: RegExp) => source.match(pattern)!.slice(1).map(Number) as number[];
    const [from, to] = numbers(/smoothstep\(([\d.]+), ([\d.]+), outside\)/);
    expect(from).toBeGreaterThan(0.7);
    expect(to).toBeLessThan(1.3);
    // The grate is a line on it. Walk the strip in the colours it really shows.
    const [inner, outer, middle] = numbers(
      /1\.0 - smoothstep\(([\d.]+), ([\d.]+), abs\(outside - ([\d.]+)\)\)/,
    );
    const [weight] = numbers(/drainStrip \* ([\d.]+)/);
    const step = (low: number, high: number, at: number) => MathUtils.smoothstep(at, low, high);
    const dark = Array.from({ length: 125 }, (_, i) => {
      const outside = i / 100;
      const ground = grass!
        .clone()
        .lerp(concrete!, step(from!, to!, outside))
        .multiply(tint);
      const grate = (1 - step(inner!, outer!, Math.abs(outside - middle!))) * weight!;
      return luminance(ground.lerp(drain!, grate)) / turf;
    }).filter((share) => share < (night ? 0.35 : 0.5)).length;
    expect(dark).toBeGreaterThan(0);
    expect(dark).toBeLessThan(35);
  },
);

it("draws the turf before the ground it hides and before the rest, however young it is", async () => {
  const { order } = await surround(true, false);
  // The leaves standing in it come first of all, at -1.
  expect(order[0]).toBeGreaterThan(-1);
  expect(order[1]).toBeGreaterThan(order[0]!);
  // Nobody else asks for an order: whatever lies on the grass is drawn over it.
  expect(order[1]).toBeLessThan(0);
});

it("keeps the colours of the surround in its vertices where no GLSL runs", async () => {
  const { corners, painted, tint } = await surround(false, false);
  expect(corners).toBe(17 * 13);
  expect(painted).toBe(true);
  expect(tint.x).toBeLessThan(tint.z);
});

it.each([
  [true, 0],
  [false, 1],
])("draws a separate puddle layer only without WebGL2 (webgl2=%s)", async (webgl2, layers) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  extend({ Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry });
  const root = createRoot(new EventTarget());
  const gl = fakeRenderer();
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
