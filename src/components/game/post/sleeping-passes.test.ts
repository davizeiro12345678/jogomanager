import { describe, expect, it, vi } from "vitest";
// @ts-expect-error -- the library ships no types; the wrapper declares its own.
import { N8AOPostPass } from "n8ao";
import {
  ChromaticAberrationEffect,
  DepthOfFieldEffect,
  EffectPass,
  type EffectComposer,
  type Pass,
} from "postprocessing";
import {
  Color,
  DepthTexture,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderTarget,
  type Material,
  type Object3D,
  type WebGLRenderer,
} from "three";

import { prepareSleepingPasses, rehearse } from "./sleeping-passes";

const materialOf = (mesh: Mesh) => mesh.material as Material;
const grass = new MeshBasicMaterial({ name: "grass", transparent: true });

function match() {
  const camera = new PerspectiveCamera();
  const scene = new Scene();
  scene.add(new Mesh(undefined, grass));
  const buffer = () => new WebGLRenderTarget(8, 8, { depthTexture: new DepthTexture(8, 8) });
  const compiled: Material[] = [];
  const read = new Set<object>();
  const getUniforms = vi.fn();
  const renderer = {
    capabilities: {},
    getClearColor: (color: Color) => color,
    getClearAlpha: () => 1,
    setClearColor: vi.fn(),
    extensions: { has: () => true },
    xr: { enabled: false },
    autoClear: false,
    info: { programs: [] },
    getRenderTarget: () => null,
    setRenderTarget: vi.fn(),
    clear: vi.fn(),
    render: vi.fn(),
    initRenderTarget: vi.fn(),
    properties: {
      get: (material: object) => {
        read.add(material);
        return { currentProgram: { getUniforms } };
      },
    },
    compile: (slice: Object3D) =>
      slice.traverse((node) => compiled.push((node as Mesh).material as Material)),
  };
  const depthCopy = buffer();
  const composer = {
    inputBuffer: buffer(),
    outputBuffer: buffer(),
    depthRenderTarget: depthCopy,
    passes: [] as Pass[],
  };
  return {
    camera,
    scene,
    compiled,
    depthCopy,
    read,
    getUniforms,
    composer: composer as unknown as EffectComposer,
    fake: renderer,
    renderer: renderer as unknown as WebGLRenderer,
  };
}

function lens({ camera, scene }: ReturnType<typeof match>) {
  const occlusion = new N8AOPostPass(scene, camera, 8, 8);
  const focus = new EffectPass(camera, new DepthOfFieldEffect(camera));
  const fringe = new EffectPass(camera, new ChromaticAberrationEffect());
  for (const pass of [occlusion, focus, fringe]) {
    pass.setDepthTexture(new DepthTexture(8, 8));
    pass.enabled = false;
  }
  return { occlusion, focus, fringe };
}

describe("rehearsing a sleeping pass", () => {
  it("finds what it draws with, without drawing", () => {
    const game = match();
    const { occlusion, focus, fringe } = lens(game);
    const found = (pass: Pass) =>
      rehearse(pass, game.renderer, game.composer, game.scene).draws.map(materialOf);
    expect(found(occlusion).length).toBeGreaterThanOrEqual(4);
    expect(found(focus).map((entry) => entry.name)).toEqual(
      expect.arrayContaining(["CircleOfConfusionMaterial", "KawaseBlurMaterial", "MaskMaterial"]),
    );
    expect(found(focus).filter((entry) => entry.name === "BokehMaterial")).toHaveLength(4);
    expect(found(fringe).map((entry) => entry.name)).toEqual(["EffectMaterial"]);
    expect(game.fake.render).not.toHaveBeenCalled();
    expect(game.fake.setRenderTarget).not.toHaveBeenCalled();
    expect(game.fake.clear).not.toHaveBeenCalled();
    expect(game.renderer.autoClear).toBe(false);
    expect(game.renderer.xr.enabled).toBe(false);
  });

  // Three builds a program for the attributes of the mesh as well. Prepared for
  // an empty one, every program was thrown away and built again on the goal.
  it("prepares each material on the very mesh the pass draws", () => {
    const game = match();
    for (const pass of Object.values(lens(game))) {
      const { draws, targets } = rehearse(pass, game.renderer, game.composer, game.scene);
      const real = new Map<Material, unknown>();
      game.fake.render.mockImplementation((drawn: Object3D) =>
        drawn.traverse((node) => {
          const mesh = node as Mesh;
          if (mesh.isMesh) real.set(materialOf(mesh), mesh.geometry);
        }),
      );
      pass.render(game.renderer, game.composer.inputBuffer, game.composer.outputBuffer, 0, false);
      const drawnInto = game.fake.setRenderTarget.mock.calls.map(([target]) => target);
      game.fake.render.mockReset();
      game.fake.setRenderTarget.mockReset();
      real.delete(grass);
      expect(new Set(targets)).toEqual(new Set(drawnInto.filter(Boolean)));
      expect(new Map(draws.map((draw) => [materialOf(draw), draw.geometry]))).toEqual(real);
      for (const draw of draws) expect(draw.geometry.getAttribute("position")).toBeDefined();
    }
  });
});

describe("preparing the sleeping passes", () => {
  it("compiles every one of them and leaves the running ones and the match alone", async () => {
    const game = match();
    const { occlusion, focus, fringe } = lens(game);
    fringe.enabled = true;
    game.composer.passes.push(occlusion, focus, fringe);
    const signal = new AbortController().signal;
    const { renderer, composer, scene, camera } = game;
    const prepared = await prepareSleepingPasses(renderer, composer, scene, camera, signal);
    const names = new Set(game.compiled.map((material) => material.name));
    expect(prepared).toBe(new Set(game.compiled).size);
    expect(game.read).toEqual(new Set(game.compiled));
    expect(game.getUniforms).toHaveBeenCalledTimes(prepared);
    const targets = game.fake.initRenderTarget.mock.calls.map(([target]) => target);
    expect(new Set(targets).size).toBeGreaterThan(8);
    expect(targets).toContain(game.depthCopy);
    expect(names).toContain("BokehMaterial");
    expect(game.compiled).not.toContain(grass);
    expect(game.compiled).not.toContain(fringe.fullscreenMaterial);
    expect(game.fake.render).not.toHaveBeenCalled();
  });

  it("stops when the match ends", async () => {
    const game = match();
    const { occlusion, focus } = lens(game);
    game.composer.passes.push(occlusion, focus);
    const abort = new AbortController();
    abort.abort();
    const { renderer, composer, scene, camera } = game;
    expect(await prepareSleepingPasses(renderer, composer, scene, camera, abort.signal)).toBe(0);
  });
});
