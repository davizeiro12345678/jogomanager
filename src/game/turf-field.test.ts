import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { matchLighting } from "./match-lighting";
import { createPitchSurfaceMaterial, pitchSurfaceUniforms } from "./pitch-material";
import { bakeTurfField } from "./turf-field";
import {
  TURF_MATTE_GLSL,
  TURF_SHADING_GLSL,
  TURF_SKY_GLSL,
  TURF_SPECULAR_GLSL,
} from "./turf-shading";

const lean = (wet: number, snow = false, low = true) =>
  createPitchSurfaceMaterial({
    wearOpacity: 0.2,
    tint: new THREE.Color("white"),
    wet,
    snow,
    high: false,
    broadcastSurface: {
      fieldHalf: [57.5, 39],
      shade: { edgeX: 45, edgeZ: 25, turn: 0, sideX: 1, sideZ: 1, strength: 0 },
      lean: low,
    },
  });

function fakeRenderer(output: THREE.WebGLRenderTarget | null, lost = false) {
  const drawn: { target: THREE.WebGLRenderTarget | null; source: string; uniforms: object }[] = [];
  let target = output;
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget: vi.fn((next: THREE.WebGLRenderTarget | null) => {
      target = next;
    }),
    render: (sheet: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>) => {
      const { fragmentShader, uniforms } = sheet.material;
      drawn.push({ target, source: fragmentShader, uniforms });
    },
    readRenderTargetPixels: (...given: unknown[]) => {
      if (!lost) (given[5] as Uint8Array).fill(77);
    },
  };
  return { renderer: renderer as unknown as THREE.WebGLRenderer, drawn, target: () => target };
}

/** What the preprocessor leaves of a text whose only switches are the turf's. */
const preprocess = (source: string, define: string, on: boolean) =>
  source.replace(
    new RegExp(`#ifdef ${define}\\n([\\s\\S]*?)(?:#else\\n([\\s\\S]*?))?#endif`, "g"),
    (_all, yes: string, no = "") => (on ? yes : no),
  );

it("draws the unchanging part of the pitch once and keeps the pixels", () => {
  const surface = lean(0);
  const uniforms = pitchSurfaceUniforms(surface);
  const output = new THREE.WebGLRenderTarget(4, 4);
  const { renderer, drawn, target } = fakeRenderer(output);
  const field = bakeTurfField(renderer, surface, false);
  expect(drawn).toHaveLength(1);
  // Never over the picture of the match, which gets its own target back.
  expect(drawn[0]!.target).not.toBe(output);
  expect(target()).toBe(output);
  // The mowing pattern and the size of the field are the very ones of the pitch.
  expect(drawn[0]!.uniforms).toHaveProperty("turfMow", uniforms.turfMow);
  expect(drawn[0]!.uniforms).toHaveProperty("pitchHalf", uniforms.pitchHalf);
  expect(uniforms.turfField.value).toBe(field);
  // Pixels on the CPU survive a lost graphics context; a render target would not.
  expect(field).toBeInstanceOf(THREE.DataTexture);
  expect(field.image.data).toHaveLength(field.image.width * field.image.height * 4);
  expect(new Set(field.image.data as Uint8Array)).toEqual(new Set([77]));
  expect(field.version).toBeGreaterThan(0);
  for (const used of [surface, field, output]) used.dispose();
});

it("leaves plain grass without wear when the graphics context is gone", () => {
  const surface = lean(0);
  const field = bakeTurfField(fakeRenderer(null, true).renderer, surface, false);
  expect([...(field.image.data as Uint8Array).slice(-4)]).toEqual([128, 128, 128, 0]);
  for (const used of [surface, field]) used.dispose();
});

it("draws it with the functions of the other presets, drifts instead of growth under snow", () => {
  const sources = [false, true].map((snow) => {
    const surface = lean(0.25, snow);
    const { renderer, drawn } = fakeRenderer(null);
    bakeTurfField(renderer, surface, snow).dispose();
    surface.dispose();
    return drawn[0]!.source;
  });
  for (const source of sources) {
    expect(source).toContain(TURF_SHADING_GLSL);
    expect(source).toMatch(/turfGround\(xz, vec2\(0\.1\d+, 0\.1\d+\), 0\.0\)/);
  }
  expect(sources[0]).toContain("turfPatch * 0.5 + 0.5, turfTraffic)");
  expect(sources[1]).toContain("turfDrifts(xz) * 0.5 + 0.5, turfTraffic)");
});

it("reads every channel back with the inverse of what it wrote", () => {
  const surface = lean(0);
  const { renderer, drawn } = fakeRenderer(null);
  bakeTurfField(renderer, surface, false).dispose();
  surface.dispose();
  const written = drawn[0]!.source.match(/vec4\(turfLay (.+?),\s*turfPatch (.+?), turfTraffic\)/)!;
  const low = preprocess(TURF_SHADING_GLSL, "TURF_LEAN", true);
  const read = [/turfLay = (.*)field\.rg(.*);/, /turfDrift = (.*)field\.b(.*);/].map((line) =>
    low.match(line)!,
  );
  expect(low).toContain("turfTraffic = field.a;");
  for (const [channel, back] of read.entries()) {
    const there = new Function(
      "value",
      "TURF_LAY_SPAN",
      `const stored = value ${written[channel + 1]}; return ${back[1]}stored${back[2]};`,
    ) as (value: number, span: number) => number;
    for (const value of [-1, -0.3, 0, 0.8]) expect(there(value, 2.4)).toBeCloseTo(value, 12);
  }
});

it("reads the drawing in the low preset only and never works it out again there", () => {
  const read = "texture2D(turfField";
  const low = preprocess(TURF_SHADING_GLSL, "TURF_LEAN", true);
  const full = preprocess(TURF_SHADING_GLSL, "TURF_LEAN", false);
  expect(low.split(read)).toHaveLength(2);
  expect(low).not.toMatch(/(?<!void )turfGround\(xz|(?<!float )turfDrifts\(xz/);
  expect(full).not.toContain("turfField");
  expect(full).toMatch(/turfGround\(xz, footprint, ragged\);/);
  expect(full).toMatch(/float drifts = turfDrifts\(xz\);/);
  expect(low).toContain("float drifts = turfDrift;");
  // No pass of the roller, however hard, may leave the range of a texel.
  const pass = TURF_SHADING_GLSL.match(/\* \(([\d.]+) \+ ([\d.]+) \* turfHash\(vec2\(floor\(s\)/)!;
  const span = TURF_SHADING_GLSL.match(/TURF_LAY_SPAN = ([\d.]+);/)!;
  expect(Number(span[1])).toBeGreaterThan(2 * (Number(pass[1]) + Number(pass[2])));
});

it("spares a dry pitch its highlights in every preset and leaves them to a wet one in each", () => {
  // Dry grass, snow by day and by night; then a damp pitch and rain.
  const weathers = [
    [0, false, true],
    [0.25, true, true],
    [0.37, true, true],
    [0.55, false, false],
    [0.9, false, false],
  ] as const;
  for (const [wet, snow, matte] of weathers)
    for (const low of [true, false]) {
      const material = lean(wet, snow, low);
      const where = `wet ${wet}, low ${low}`;
      expect("TURF_MATTE" in (material.defines ?? {}), where).toBe(matte);
      // Under a coat the highlights would be missing where it is thin.
      if (matte) expect(material, where).not.toBeInstanceOf(THREE.MeshPhysicalMaterial);
      material.dispose();
    }
  // The low preset keeps its light to the last digit.
  const low = lean(0);
  expect(low.defines).toMatchObject({ TURF_KEEP: "1.0", TURF_GLEAM: "0.010", TURF_GRAZE: "0.0" });
  low.dispose();
});

/** A scalar function of the engine's own GLSL, run exactly as it is written there. */
const engine = (chunk: string, name: string) => {
  const [, given, body] = chunk.match(
    new RegExp(`float ${name}\\(([^)]*)\\) \\{([\\s\\S]*?)\\n\\}`),
  )!;
  return new Function(
    ...given!.replaceAll("const in float ", "").split(","),
    `const { max, sqrt } = Math, EPSILON = 1e-6, RECIPROCAL_PI = 1 / Math.PI;
    const pow2 = (x) => x * x, exp2 = (x) => 2 ** x; ${body!.replaceAll("float ", "let ")}`,
  ) as (...values: number[]) => number;
};
const spread = engine(THREE.ShaderChunk.lights_physical_pars_fragment, "D_GGX");
const masked = engine(THREE.ShaderChunk.lights_physical_pars_fragment, "V_GGX_SmithCorrelated");
const fresnel = engine(THREE.ShaderChunk.common, "F_Schlick");

const from = (up: number, turn: number) =>
  new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - up, turn);
const share = (term: string) => Number(TURF_SPECULAR_GLSL.match(term)![1]);
const GRAZING = share("specularF90 = mix\\(([\\d.]+)");
const FACING = 0.04 * share("specularColorBlended \\*= mix\\(([\\d.]+)");

/** What the engine mirrors of a lamp on dry, flat turf, as a share of white. */
function mirrored(lamp: THREE.Vector3, eye: THREE.Vector3, facing: number): number {
  const half = lamp.clone().add(eye).normalize();
  const alpha = 0.98 ** 2;
  return (
    Math.PI *
    fresnel(facing, GRAZING, eye.dot(half)) *
    masked(alpha, lamp.y, eye.y) *
    spread(alpha, half.y)
  );
}

it("answers a lamp as the engine's highlight does, at every height and side of the lens", () => {
  const squares = TURF_MATTE_GLSL.match(
    /float back = max\(0\.0, -dot\(eye, lamp\.direction\)\);\s*((?:back \*= back;\s*)+)/,
  )![1]!;
  const white = TURF_MATTE_GLSL.match(
    /diffuseContribution \* TURF_KEEP \+ (TURF_GLEAM[^)]*)\)/,
  )![1]!;
  const fit = new Function(
    "facing",
    "TURF_GLEAM",
    "TURF_GRAZE",
    `let back = Math.max(0, facing); ${squares} return ${white};`,
  ) as (facing: number, gleam: number, graze: number) => number;
  const full = lean(0, false, false);
  const [gleam, graze, keep] = ["TURF_GLEAM", "TURF_GRAZE", "TURF_KEEP"].map((name) =>
    Number(full.defines![name]),
  );
  full.dispose();
  // What the engine mirrors it takes from the colour: grass, chalk and snow alike.
  for (const height of [20, 30, 45, 70])
    for (let side = 0; side < 24; side++) {
      const eye = from((height * Math.PI) / 180, (side * Math.PI) / 12);
      const lamp = new THREE.Vector3(...matchLighting("dia", "seco", false).keyPosition);
      const half = lamp.normalize().add(eye).normalize();
      expect(Math.abs(keep! - (1 - fresnel(0.04, GRAZING, eye.dot(half))))).toBeLessThan(0.012);
    }
  expect(TURF_MATTE_GLSL.match(/diffuseContribution \* TURF_KEEP/g)).toHaveLength(2);

  const errors = (rise: number, heights: number[]) =>
    (["dia", "entardecer", "noite"] as const).flatMap((time) => {
      const lamp = new THREE.Vector3(...matchLighting(time, "seco", false).keyPosition).normalize();
      return heights.flatMap((height) =>
        Array.from({ length: 24 }, (_, side) => {
          const eye = from((height * Math.PI) / 180, (side * Math.PI) / 12);
          return Math.abs(fit(-eye.dot(lamp), gleam!, rise) - mirrored(lamp, eye, FACING));
        }),
      );
    });
  const low = [4, 8, 14];
  const high = [20, 30, 45, 70];
  const mean = (all: number[]) => all.reduce((sum, value) => sum + value, 0) / all.length;
  // From the gantry nobody can tell them apart; on the grass, facing the sun,
  // the fit may miss by a few hundredths where the plain trace misses by more.
  expect(Math.max(...errors(graze!, high))).toBeLessThan(0.01);
  expect(Math.max(...errors(graze!, low))).toBeLessThan(0.02);
  expect(mean(errors(graze!, [...low, ...high]))).toBeLessThan(0.004);
  expect(Math.max(...errors(0, low))).toBeGreaterThan(3 * Math.max(...errors(graze!, low)));
});

it("gives a dry pitch the light of the sky, and as much of its mirror image as the engine", () => {
  const dry = preprocess(TURF_SKY_GLSL, "TURF_MATTE", true);
  expect(dry).toContain("irradiance += iblIrradiance;");
  expect(preprocess(TURF_SKY_GLSL, "TURF_MATTE", false).trim()).toBe(
    "#include <lights_fragment_maps>",
  );
  // The engine itself still adds it for other materials only: never twice.
  expect(THREE.ShaderChunk.lights_fragment_end).toMatch(
    /#if defined\( LAMBERT \) \|\| defined\( PHONG \)\s+irradiance \+= iblIrradiance;\s+#endif/,
  );
  const image = new Function(
    "dotNVms",
    `const pow2 = (x) => x * x; return ${dry.match(/RECIPROCAL_PI \* (\(.+\));/)![1]};`,
  ) as (facing: number) => number;
  const steps = 48;
  for (const facing of [0.07, 0.2, 0.4, 0.7, 0.95]) {
    const eye = from(Math.asin(facing), 0);
    let whole = 0;
    // An even sky over the whole dome.
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < steps * 2; j++) {
        const up = (i + 0.5) / steps;
        const lamp = from(Math.asin(up), ((j + 0.5) / steps) * Math.PI);
        whole += (mirrored(lamp, eye, 0.04) * up) / (steps * steps);
      }
    expect(Math.abs(image(facing) - whole), `facing ${facing}`).toBeLessThan(0.003);
  }
});
