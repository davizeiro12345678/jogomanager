import {
  Camera,
  HalfFloatType,
  Mesh,
  Scene,
  UnsignedInt101111Type,
  type Material,
  type Object3D,
  type ShaderMaterial,
  type Texture,
  type Vector2,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from "three";
import { describe, expect, it } from "vitest";

import { gradeLut } from "@/game/graphics/grade";
import { brightShader, CLEAN_LIGHT, LeanPicture, pictureShader } from "./lean-picture";

const WIDTH = 1280;
const HEIGHT = 720;
type Draw = {
  drawn: Object3D;
  target: WebGLRenderTarget | null;
  material: ShaderMaterial | null;
  read: Texture | null;
  cleared: boolean;
};

/** Notes what is drawn, into what and from what. */
function recorder(output: WebGLRenderTarget | null = null) {
  const draws: Draw[] = [];
  let target = output;
  const renderer = {
    autoClear: true,
    getDrawingBufferSize: (size: Vector2) => size.set(WIDTH, HEIGHT),
    getRenderTarget: () => target,
    setRenderTarget: (next: WebGLRenderTarget | null) => {
      target = next;
    },
    render: (drawn: Object3D) => {
      const sheet = drawn.children[0] as Mesh | undefined;
      const material = (sheet?.material as ShaderMaterial | undefined) ?? null;
      const read = (material?.uniforms["inputBuffer"]?.value as Texture | undefined) ?? null;
      draws.push({ drawn, target, material, read, cleared: renderer.autoClear });
    },
  };
  return { draws, renderer, gl: renderer as unknown as WebGLRenderer };
}

const look = (moment: "match" | "drama") => ({
  bloom: moment === "match" ? 0.05 : 0.1,
  bloomThreshold: 2,
  vignette: 0.13,
  grade: gradeLut("dia", "limpo", moment),
});

function frame(output: WebGLRenderTarget | null = null) {
  const picture = new LeanPicture({ samples: 4, floats: true });
  picture.look(look("match"));
  const match = new Scene();
  const { draws, renderer, gl } = recorder(output);
  picture.render(gl, match, new Camera());
  return { picture, match, draws, renderer, gl };
}

describe("the picture of the Média level", () => {
  it("draws the match once and the whole screen once", () => {
    const { picture, match, draws, renderer } = frame();
    expect(draws[0]).toMatchObject({ drawn: match, target: picture.scene, cleared: true });
    expect(draws.filter((entry) => entry.drawn === match)).toHaveLength(1);
    expect(draws.filter((entry) => entry.target === null)).toHaveLength(1);
    expect(draws.at(-1)).toMatchObject({ target: null, material: picture.picture });
    const between = draws.slice(1, -1).map(({ target }) => target!.width * target!.height);
    const glow = between.reduce((sum, pixels) => sum + pixels, 0) / (WIDTH * HEIGHT);
    expect(glow).toBeLessThan(1 / 20);
    // Its own drawings cover their target, and the next frame clears as before.
    expect(draws.slice(1).some((entry) => entry.cleared)).toBe(false);
    expect(renderer.autoClear).toBe(true);
  });

  it("hands the picture to whoever was drawing", () => {
    const outer = new LeanPicture({ samples: 0, floats: true }).scene;
    const { draws, gl } = frame(outer);
    expect(draws.at(-1)!.target).toBe(outer);
    expect(gl.getRenderTarget()).toBe(outer);
  });

  it("never reads what it is drawing into", () => {
    for (const { target, read, material } of frame().draws) {
      expect(read === null || read !== target?.texture).toBe(true);
      const sharper = material?.uniforms["sharper"]?.value as Texture | undefined;
      expect(sharper === undefined || sharper !== target?.texture).toBe(true);
    }
  });

  it("keeps the scene in the bytes of a plain canvas, and smooth", () => {
    const { scene } = frame().picture;
    expect(scene.texture.type).toBe(UnsignedInt101111Type);
    expect(scene.samples).toBe(4);
    // Copying the samples of the depth costs as much as the ones of the color.
    expect(scene.resolveDepthBuffer).toBe(false);
    const older = new LeanPicture({ samples: 4, floats: false });
    expect(older.scene.texture.type).toBe(HalfFloatType);
  });

  it("builds nothing on a goal", () => {
    const { picture, draws, gl, match } = frame();
    const built = () =>
      draws.map(({ material, target }) => [material, material?.version, target, target?.width]);
    const before = built();
    draws.length = 0;
    picture.look(look("drama"));
    picture.render(gl, match, new Camera());
    expect(built()).toEqual(before);
    expect(picture.picture.uniforms["lut"]!.value).toBe(gradeLut("dia", "limpo", "drama"));
  });

  it("frees everything it made", () => {
    const picture = new LeanPicture({ samples: 4, floats: true });
    const freed = new Set<unknown>();
    const parts: (WebGLRenderTarget | Material)[] = [
      picture.scene,
      ...picture.glow,
      picture.bright,
      picture.shrink,
      picture.spread,
      picture.picture,
    ];
    for (const part of parts)
      (part as Material).addEventListener("dispose", () => void freed.add(part));
    picture.dispose();
    expect(freed.size).toBe(parts.length);
  });
});

describe("a broken pixel of the match", () => {
  /** Runs the shader's own test of one channel. */
  const clean = (value: number) => {
    const channel = /\(c\.r > .+\? c\.r : 0\.0/.exec(CLEAN_LIGHT)![0];
    const read = new Function("c", `return ${channel};`) as (c: { r: number }) => number;
    return Math.min(read({ r: value }), 24);
  };

  it("is cleaned", () => {
    expect([NaN, Infinity, -Infinity, 1e9, -1].map(clean)).toEqual([0, 0, 0, 0, 0]);
    expect([0, 0.18, 2.8, 24, 900].map(clean)).toEqual([0, 0.18, 2.8, 24, 24]);
  });

  it("never reaches the glow or the screen", () => {
    for (const shader of [brightShader, pictureShader]) {
      const reads = shader.match(/texture2D\(inputBuffer/g) ?? [];
      const cleaned = shader.match(/cleanLight\(texture2D\(inputBuffer/g) ?? [];
      expect(reads.length).toBeGreaterThan(0);
      expect(cleaned).toHaveLength(reads.length);
    }
    // Only those two shaders read the match; the blur reads what they cleaned.
    const { picture, draws } = frame();
    const readers = draws.filter((entry) => entry.read === picture.scene.texture);
    expect(readers.map((entry) => entry.material)).toEqual([picture.bright, picture.picture]);
  });
});
