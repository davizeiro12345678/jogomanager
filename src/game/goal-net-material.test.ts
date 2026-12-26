import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { lightNetCords, NET_ALPHA_TEST } from "./goal-net-material";

function compiled() {
  const material = new THREE.MeshStandardMaterial();
  lightNetCords(material);
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  const shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(
    shader as unknown as THREE.WebGLProgramParametersWithUniforms,
    {} as THREE.WebGLRenderer,
  );
  material.dispose();
  return shader.fragmentShader;
}

it("keeps a far net as a haze and lights its cords from the lamp", () => {
  const fragmentShader = compiled();
  // Without a mask the material keeps its own opacity; with one, distance
  // trades crisp cords for their share of the pixel.
  expect(fragmentShader).toContain("#ifdef USE_ALPHAMAP\n  // Crisp cords up close");
  expect(fragmentShader).toContain("fwidth(vAlphaMapUv)");
  expect(fragmentShader).not.toContain("#include <alphamap_fragment>");
  // A scene without a key light must still compile.
  expect(fragmentShader).toMatch(/#if NUM_DIR_LIGHTS > 0\s[^#]*directionalLights\[0\]/);
  // A cord thinner than a pixel covers little of it and must survive the test.
  expect(NET_ALPHA_TEST).toBeLessThan(0.05);
});

/** Millimetres per pixel: a replay at the post, a close shot, both ends of TV. */
const PIXELS = [1, 16, 46, 125];
/** Opacity that `StadiumGoals` gives the net. */
const OPACITY = 0.9;
const CELL = 125;

/** One axis of the mesh, by the lines of the shader itself: every step there works
 * on each axis alone, so they read the same with plain numbers. */
function cordShare(uv: number, uvPerPixel: number): number {
  const fragmentShader = compiled();
  const start = fragmentShader.indexOf("vec2 mesh =");
  const lines = fragmentShader
    .slice(start, fragmentShader.indexOf("diffuseColor.a *=", start))
    .replaceAll("fwidth(vAlphaMapUv)", "uvPerPixel")
    .replaceAll("vec2(", "(")
    .replaceAll("vec2 ", "let ");
  const glsl = {
    floor: Math.floor,
    min: Math.min,
    max: Math.max,
    fract: (x: number) => x - Math.floor(x),
    mix: (a: number, b: number, t: number) => a + (b - a) * t,
    smoothstep: (low: number, high: number, x: number) => THREE.MathUtils.smoothstep(x, low, high),
  };
  const names = ["vAlphaMapUv", "uvPerPixel", ...Object.keys(glsl)];
  const run = new Function(...names, `${lines}; return cord;`);
  return run(uv, uvPerPixel, ...Object.values(glsl)) as number;
}

/** A row of pixels, as many as cross a whole number of cells. */
function row(pixel: number, phase: number): number[] {
  const uvPerPixel = pixel / CELL / 4;
  return Array.from({ length: CELL }, (_, i) => cordShare(phase / 4 + i * uvPerPixel, uvPerPixel));
}

describe("mesh of the net", () => {
  it("covers the same share of the picture from any distance and in any phase", () => {
    expect(compiled()).toContain("diffuseColor.a *= 1.0 - (1.0 - cord.x) * (1.0 - cord.y);");
    for (const pixel of PIXELS)
      for (const phase of [0, 0.013, 0.37, 0.9]) {
        const mean = row(pixel, phase).reduce((sum, share) => sum + share, 0) / CELL;
        const cover = 1 - (1 - mean) ** 2;
        // Real nets hide 5 to 7% of what stands behind them, never a fifth.
        expect(cover).toBeGreaterThan(0.06);
        expect(cover).toBeLessThan(0.08);
        expect(cover).toBeCloseTo(0.0784, 4);
      }
  });

  it("keeps that share once the material has cut its empty holes", () => {
    for (const pixel of [16, 40, 43, 48, 50, 56]) {
      const cords = row(pixel, 0.37);
      let sum = 0;
      for (const x of cords)
        for (const y of cords) {
          const alpha = OPACITY * (1 - (1 - x) * (1 - y));
          if (alpha >= NET_ALPHA_TEST) sum += alpha;
        }
      const drawn = sum / cords.length ** 2;
      expect(Math.abs(drawn / (OPACITY * 0.0784) - 1), `${pixel} mm`).toBeLessThan(0.01);
    }
  });

  it("shows whole cords up close, faint ones in play and no crawling grid far away", () => {
    const peak = PIXELS.map((pixel) => Math.max(...row(pixel, 0.01)));
    const hole = PIXELS.map((pixel) => Math.min(...row(pixel, 0.01)));
    expect(peak[0]).toBeCloseTo(1, 6);
    expect(peak[1]).toBeGreaterThan(0.3);
    expect(peak[2]).toBeLessThan(0.12);
    expect(peak[3]! - hole[3]!).toBeLessThan(1e-9);
    expect(hole.slice(0, 2)).toEqual([0, 0]);
  });
});

it("lights a cord like the visible half of a cylinder, and never puts it out", () => {
  const line = /float lit = (.*);/.exec(compiled())![1]!;
  const lit = new Function("face", "max", `return ${line};`) as (
    face: number,
    max: typeof Math.max,
  ) => number;
  for (let degrees = 0; degrees <= 180; degrees += 5) {
    const angle = THREE.MathUtils.degToRad(degrees);
    const cylinder = (Math.sin(angle) + (Math.PI - angle) * Math.cos(angle)) / 4;
    expect(Math.abs(lit(Math.cos(angle), Math.max) - Math.max(0.35, cylinder))).toBeLessThan(0.01);
  }
});
