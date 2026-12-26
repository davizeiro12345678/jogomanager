import { expect, it, vi } from "vitest";
import * as THREE from "three";
import { createPitchSurfaceMaterial, pitchSurfaceUniforms } from "./pitch-material";
import { bakeTurfField } from "./turf-field";
import { TURF_SHADING_GLSL } from "./turf-shading";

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

it("spares a dry low pitch its highlights and leaves them to rain and to the other presets", () => {
  const cases: [THREE.MeshStandardMaterial, boolean][] = [
    [lean(0), true],
    [lean(0.37, true), true],
    [lean(0.9), false],
    [lean(0, false, false), false],
  ];
  for (const [material, matte] of cases) {
    expect("TURF_MATTE" in (material.defines ?? {})).toBe(matte);
    material.dispose();
  }
});
