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
import {
  brightShader,
  CLEAN_LIGHT,
  LeanPicture,
  pictureShader,
  sharpnessFor,
} from "./lean-picture";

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
function recorder(output: WebGLRenderTarget | null = null, ratio = 1) {
  const draws: Draw[] = [];
  let target = output;
  const renderer = {
    autoClear: true,
    getPixelRatio: () => ratio,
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

/** The lines of the sharpening itself, on a point with `around` on its four sides. */
const sharpened = (light: number, ...around: [number, number, number, number]) => {
  const lines = pictureShader
    .slice(pictureShader.indexOf("float low ="), pictureShader.indexOf("return light * (s"))
    .replaceAll("float ", "let ")
    .replace("dot(ring, vec4(1.0))", "(ring.x + ring.y + ring.z + ring.w)");
  const run = new Function("e", "ring", "sharpness", "min", "max", `${lines}; return s / (1 - s);`);
  const scale = (value: number) => value / (1 + value);
  const [x, y, z, w] = around.map(scale);
  return run(scale(light), { x, y, z, w }, 0.6, Math.min, Math.max) as number;
};
const evenly = (light: number) => [light, light, light, light] as [number, number, number, number];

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

  it("builds the program of every one of its drawings beforehand", () => {
    const picture = new LeanPicture({ samples: 0, floats: true });
    const { draws, renderer, gl } = recorder();
    const built: [Material | null, boolean][] = [];
    Object.assign(renderer, {
      compile: (stage: Object3D) =>
        built.push([
          (stage.children[0] as Mesh).material as Material,
          renderer.getRenderTarget() === null,
        ]),
    });
    picture.prepare(gl);
    expect(renderer.getRenderTarget()).toBeNull();
    picture.look(look("match"));
    picture.render(gl, new Scene(), new Camera());
    // Program and output: the canvas needs another one than an offscreen target.
    const used = draws.slice(1).map(({ material, target }) => [material, target === null]);
    for (const drawing of used) expect(built).toContainEqual(drawing);
  });

  it("sharpens only a picture the screen enlarges", () => {
    const sharpness = (ratio: number) => {
      const picture = new LeanPicture({ samples: 0, floats: true });
      picture.look(look("match"));
      picture.render(recorder(null, ratio).gl, new Scene(), new Camera());
      return picture.picture.uniforms["sharpness"]!.value as number;
    };
    expect(sharpness(1)).toBe(0);
    expect(sharpness(0.77)).toBeGreaterThan(0.4);
    expect(sharpnessFor(1.5, 1.25)).toBe(0);
    expect(sharpnessFor(0.4, 2)).toBe(0.85);
    expect(pictureShader).toContain("if (sharpness > 0.0) c = sharpen(c);");
  });

  it("draws a thin line apart without a black hole or a glow", () => {
    expect(sharpened(0.3, ...evenly(0.3))).toBeCloseTo(0.3, 9);
    // A dark line on lit grass stays a colour, and a white one no lamp.
    expect(sharpened(0.04, ...evenly(0.33))).toBeGreaterThan(0.005);
    expect(sharpened(0.04, ...evenly(0.33))).toBeLessThan(0.04);
    expect(sharpened(4.3, ...evenly(0.33))).toBeGreaterThan(4.3);
    expect(sharpened(4.3, ...evenly(0.33))).toBeLessThan(14);
    for (const light of [0, 24])
      expect(Number.isFinite(sharpened(light, ...evenly(24 - light)))).toBe(true);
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
      expect(cleaned.length).toBeGreaterThan(0);
      // Only the neighbours of the sharpening come raw: they decide for one point,
      // and a broken one among them leaves that point as it was.
      expect(reads).toHaveLength(cleaned.length + (shader === pictureShader ? 1 : 0));
    }
    expect(pictureShader).toMatch(/float level\([^}]*texture2D\(inputBuffer/);
    for (const broken of [NaN, Infinity]) {
      expect(sharpened(0.3, broken, 0.2, 0.4, 0.3)).toBeCloseTo(0.3, 9);
      expect(sharpened(0.3, 0.2, 0.4, 0.3, broken)).toBeCloseTo(0.3, 9);
    }
    // Only those two shaders read the match; the blur reads what they cleaned.
    const { picture, draws } = frame();
    const readers = draws.filter((entry) => entry.read === picture.scene.texture);
    expect(readers.map((entry) => entry.material)).toEqual([picture.bright, picture.picture]);
  });
});
