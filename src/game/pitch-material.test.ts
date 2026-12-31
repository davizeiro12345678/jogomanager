import { expect, it } from "vitest";
import * as THREE from "three";
import { createPitchSurfaceMaterial, pitchSurfaceUniforms } from "./pitch-material";
import { TURF_MATTE_GLSL, TURF_SKY_GLSL } from "./turf-shading";

type Options = Parameters<typeof createPitchSurfaceMaterial>[0];
const PLAIN: Options = { wearOpacity: 0, tint: new THREE.Color("white"), wet: 0, high: false };
const FIELD: NonNullable<Options["broadcastSurface"]> = {
  fieldHalf: [57.5, 39],
  shade: { edgeX: 45, edgeZ: 25, turn: 0, sideX: 1, sideZ: 1, strength: 0.36 },
};

function compile(material: THREE.Material) {
  const source =
    material instanceof THREE.MeshPhysicalMaterial
      ? THREE.ShaderLib.physical
      : THREE.ShaderLib.standard;
  const shader = {
    uniforms: {} as Record<string, { value: unknown }>,
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
  };
  material.onBeforeCompile(
    shader as unknown as Parameters<typeof material.onBeforeCompile>[0],
    {} as THREE.WebGLRenderer,
  );
  return shader;
}

it("separates the native, the full and the lean pitch programs", () => {
  const native = createPitchSurfaceMaterial(PLAIN);
  const full = createPitchSurfaceMaterial({ ...PLAIN, broadcastSurface: FIELD });
  const lean = createPitchSurfaceMaterial({ ...PLAIN, broadcastSurface: { ...FIELD, lean: true } });
  const keys = [native, full, lean].map((material) => material.customProgramCacheKey());
  expect(new Set(keys).size).toBe(3);
  expect(native.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
  expect(lean.defines).toHaveProperty("TURF_LEAN");
  expect(lean.defines).toHaveProperty("STANDARD");
  expect(full.defines).not.toHaveProperty("TURF_LEAN");
  // The switch is a define, so both programs hold the same text.
  expect(compile(lean).fragmentShader).toBe(compile(full).fragmentShader);
  [native, full, lean].forEach((material) => material.dispose());
});

it("reads the leaves and the stored field once each for the low preset, without a second coat", () => {
  const lean = createPitchSurfaceMaterial({
    ...PLAIN,
    wet: 0.9,
    broadcastSurface: { ...FIELD, lean: true },
  });
  expect(lean).not.toBeInstanceOf(THREE.MeshPhysicalMaterial);
  // What the preprocessor leaves of the text that the pitch adds.
  const added = compile(lean)
    .fragmentShader.replace(/#ifndef TURF_LEAN\n[\s\S]*?#endif/g, "")
    .replace(/#ifdef TURF_LEAN\n([\s\S]*?)(?:#else[\s\S]*?)?#endif/g, "$1");
  expect(added).not.toContain("TURF_LEAN");
  expect(added.match(/texture2D\(turfTile/g)).toHaveLength(1);
  expect(added.match(/texture2D\(turfField/g)).toHaveLength(1);
  expect(added).not.toMatch(/texture(?:2D|Lod)\((?:pitchWear|turfAlbedo|pitchMarkings)/);
  // Constants, so that the compiler leaves out what they switch off.
  expect(added).toMatch(/const float turfPool = 0\.0;/);
  expect(added.match(/turfPool = /g)).toHaveLength(1);
  expect(added).toMatch(/const float pitchWet = TURF_WET;/);
  expect(added).not.toMatch(/uniform float pitchWet\b/);
  expect(lean.defines).toHaveProperty("TURF_WET", "0.9000");
  // Paint, mowing and colour are the very ones of the other presets.
  for (const shared of ["pitchPaint(groundXZ", "turfColour(groundXZ", "turfLamps(groundXZ"])
    expect(added).toContain(shared);
  lean.dispose();
});

it("replaces the highlights of the lamps through switches that the engine still has", () => {
  const lean = createPitchSurfaceMaterial({ ...PLAIN, broadcastSurface: { ...FIELD, lean: true } });
  expect(compile(lean).fragmentShader).toContain(TURF_MATTE_GLSL);
  for (const name of ["RE_Direct", "RE_IndirectDiffuse", "RE_IndirectSpecular"]) {
    expect(THREE.ShaderChunk.lights_physical_pars_fragment).toMatch(
      new RegExp(`#define ${name}\\s`),
    );
    expect(TURF_MATTE_GLSL).toContain(`#undef ${name}\n`);
  }
  lean.dispose();
});

it("hands the sky back to a dry pitch between the engine reading it and spending it", () => {
  const full = createPitchSurfaceMaterial({ ...PLAIN, broadcastSurface: FIELD });
  expect(full.defines).toHaveProperty("TURF_MATTE");
  const { fragmentShader } = compile(full);
  const at = fragmentShader.indexOf(TURF_SKY_GLSL);
  // `dotNVms` and `irradiance` come from the lamps before it.
  expect(at).toBeGreaterThan(fragmentShader.lastIndexOf("float dotNVms"));
  expect(at).toBeGreaterThan(fragmentShader.lastIndexOf("vec3 irradiance = "));
  expect(at).toBeLessThan(fragmentShader.indexOf("#include <lights_fragment_end>"));
  const rain = createPitchSurfaceMaterial({ ...PLAIN, wet: 0.9, broadcastSurface: FIELD });
  expect(rain).toBeInstanceOf(THREE.MeshPhysicalMaterial);
  expect(rain.defines).not.toHaveProperty("TURF_MATTE");
  [full, rain].forEach((material) => material.dispose());
});

it("retains cached pitch maps in one opaque surface and reserves the wet coat for rain", () => {
  const map = new THREE.Texture();
  let disposed = false;
  map.addEventListener("dispose", () => {
    disposed = true;
  });
  const options = {
    albedo: map,
    roughness: map,
    normal: map,
    normalScale: new THREE.Vector2(0.4, 0.4),
    wearOpacity: 0.4,
    tint: new THREE.Color("white"),
    wet: 0,
    high: true,
  };
  const dry = createPitchSurfaceMaterial(options);
  const rain = createPitchSurfaceMaterial({ ...options, wet: 0.9 });
  expect(dry).toBeInstanceOf(THREE.MeshStandardMaterial);
  expect(dry).not.toBeInstanceOf(THREE.MeshPhysicalMaterial);
  expect(rain).toBeInstanceOf(THREE.MeshPhysicalMaterial);
  expect((rain as THREE.MeshPhysicalMaterial).clearcoat).toBeGreaterThan(0);
  expect((rain as THREE.MeshPhysicalMaterial).clearcoatRoughness).toBeGreaterThan(0.45);
  expect(dry.transparent).toBe(false);
  expect(dry.depthWrite).toBe(true);
  expect(dry.map).toBe(map);
  dry.dispose();
  rain.dispose();
  expect(disposed).toBe(false);
  map.dispose();
});

it("wears the sward by the owner's setting and lays paint over the soil", () => {
  const material = createPitchSurfaceMaterial({
    ...PLAIN,
    wearOpacity: 0.2,
    broadcastSurface: FIELD,
  });
  const { fragmentShader, uniforms } = compile(material);
  const bare = fragmentShader.match(/turfTraffic \* \(([\d.]+) \+ ([\d.]+) \* pitchWearOpacity\)/);
  // Nobody can turn the wear of the goal mouths off, nor paint a mud bath.
  const share = (opacity: number) => Number(bare![1]) + Number(bare![2]) * opacity;
  expect(share(0.08)).toBeLessThan(0.4);
  expect(share(0.46)).toBeLessThanOrEqual(1.01);
  expect(share(0.46)).toBeGreaterThan(share(0.08) * 2);
  // Boots bare it: the first whistle finds a pitch that was just looked after.
  const played = fragmentShader.match(
    /pitchWearOpacity\) \* \(([\d.]+) \+ ([\d.]+) \* pitchPlayed\)/,
  )!;
  const worn = (minute: number) => Number(played[1]) + (Number(played[2]) * minute) / 90;
  expect(worn(90)).toBeCloseTo(1.25);
  expect(worn(0)).toBeLessThan(worn(90) / 3);
  expect(uniforms).toHaveProperty("pitchWearOpacity", { value: 0.2 });
  expect(fragmentShader.match(/pitchPaint\(groundXZ,/g)).toHaveLength(1);
  expect(fragmentShader.indexOf("float bareGround")).toBeLessThan(
    fragmentShader.indexOf("vec4 paint"),
  );
  expect(fragmentShader).toContain("leafLean *= 1.0 - pitchPaintCoverage * 0.55");
  expect(fragmentShader).toContain("0.94 - pitchWet * 0.08, pitchPaintCoverage)");
  material.dispose();
});

it("grows one green for every club without a colour map, tinted by the owner's choice", () => {
  const tint = new THREE.Color(0.8, 0.8, 0.8);
  const material = createPitchSurfaceMaterial({ ...PLAIN, tint, broadcastSurface: FIELD });
  const { fragmentShader, uniforms } = compile(material);
  expect(material).toHaveProperty("map", null);
  expect(fragmentShader).toContain("vec3(0.0375, 0.1395, 0.0278) * turfTint");
  expect((uniforms["turfTint"]!.value as THREE.Color).toArray()).toEqual([0.8, 0.8, 0.8]);
  expect(uniforms["turfTint"]!.value).not.toBe(tint);
  material.dispose();
});

it("preserves the requested turf tint when albedo is unavailable", () => {
  const tint = new THREE.Color("#80b090");
  const before = tint.clone();
  const material = createPitchSurfaceMaterial({
    albedo: null,
    roughness: null,
    normal: null,
    normalScale: new THREE.Vector2(0.4, 0.4),
    wearOpacity: 0,
    tint,
    wet: 0,
    high: true,
  });
  expect(material.color.toArray()).toEqual(new THREE.Color("#2a5c32").multiply(before).toArray());
  expect(tint.toArray()).toEqual(before.toArray());
  material.dispose();
});

it.each([NaN, Infinity, -Infinity])(
  "keeps non-finite weather and wear out of the shader (%s)",
  (invalid) => {
    const map = new THREE.Texture();
    const material = createPitchSurfaceMaterial({
      albedo: map,
      roughness: map,
      normal: null,
      normalScale: new THREE.Vector2(0.4, 0.4),
      wearOpacity: invalid,
      tint: new THREE.Color("white"),
      wet: invalid,
      high: true,
      broadcastSurface: FIELD,
    });
    const source = THREE.ShaderLib.standard;
    const shader = {
      uniforms: { ...source.uniforms },
      vertexShader: source.vertexShader,
      fragmentShader: source.fragmentShader,
    };
    material.onBeforeCompile(
      shader as Parameters<typeof material.onBeforeCompile>[0],
      {} as THREE.WebGLRenderer,
    );
    expect(material).not.toBeInstanceOf(THREE.MeshPhysicalMaterial);
    expect(shader.uniforms).toHaveProperty("pitchWet", { value: 0 });
    expect(shader.uniforms).toHaveProperty("pitchWearOpacity", { value: 0 });
    material.dispose();
    map.dispose();
  },
);

it("merges the broadcast grass response and soft architectural shade only in WebGL", () => {
  const fallback = {
    albedo: null,
    roughness: null,
    normal: null,
    normalScale: new THREE.Vector2(),
    wearOpacity: 0,
    tint: new THREE.Color("white"),
    wet: 0,
    high: false,
  };
  const broadcastSurface = {
    fieldHalf: [57.5, 39] as const,
    shade: { edgeX: 45, edgeZ: 25, turn: 0, sideX: 1, sideZ: 1, strength: 0.36 },
  };
  const material = createPitchSurfaceMaterial({ ...fallback, broadcastSurface });
  const plain = createPitchSurfaceMaterial(fallback);
  expect(material.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
  const lib = THREE.ShaderLib.physical;
  const shader = {
    uniforms: { ...lib.uniforms },
    vertexShader: lib.vertexShader,
    fragmentShader: lib.fragmentShader,
  };
  material.onBeforeCompile(
    shader as Parameters<typeof material.onBeforeCompile>[0],
    {} as THREE.WebGLRenderer,
  );
  // The sward answers to the lens position, from the point being shaded.
  expect(shader.fragmentShader).toContain("vec2 view = cameraPosition.xz - xz");
  expect(shader.fragmentShader).toContain("turfColour(groundXZ, mowFootprint");
  // Sine products over world space drew a lattice that moved with the lens.
  expect(shader.fragmentShader).toContain("float turfNoise(vec2 p)");
  expect(shader.fragmentShader).not.toMatch(/(tuft|leaf|turf)\w* = sin\(/);
  // Stripes soften by the metres one pixel covers instead of aliasing.
  expect(shader.fragmentShader).toContain("(0.10 + footprint) * turfMow.z");
  // The way the leaves lie, seen from the lens and from the lamps, is the only
  // thing that tells two stripes apart: a baked tone would survive a camera cut.
  expect(shader.fragmentShader).toContain("-dot(turfLay, view * grazing + pitchKeyDirection.xz");
  expect(shader.fragmentShader.match(/colour[^;]*turfLay/g)).toBeNull();
  expect(shader.fragmentShader).toContain("outgoingLight *= turfLightField(groundXZ)");
  // Whatever the sun lights by itself goes dark behind the stands.
  expect(shader.fragmentShader).toMatch(
    /dot\(view, pitchKeyDirection\.xz\)[^;]*\* \(1\.0 - turfShade\(xz\)\)/,
  );
  expect(shader.fragmentShader).toContain("mix(0.6, 0.18, pitchWet)");
  expect(material.transparent).toBe(false);
  expect(material.depthWrite).toBe(true);
  [material, plain].forEach((entry) => entry.dispose());
});

it("floods worn turf and mirrors the lamps inside the pitch program, with no water layer", () => {
  const rain = createPitchSurfaceMaterial({
    albedo: null,
    roughness: null,
    normal: null,
    normalScale: new THREE.Vector2(),
    wearOpacity: 0,
    tint: new THREE.Color("white"),
    wet: 1,
    high: true,
    broadcastSurface: {
      fieldHalf: [57.5, 39],
      shade: { edgeX: 45, edgeZ: 25, turn: 0, sideX: 1, sideZ: 1, strength: 0.36 },
    },
  });
  const lib = THREE.ShaderLib.physical;
  const shader = {
    uniforms: {},
    vertexShader: lib.vertexShader,
    fragmentShader: lib.fragmentShader,
  };
  rain.onBeforeCompile(
    shader as Parameters<typeof rain.onBeforeCompile>[0],
    {} as THREE.WebGLRenderer,
  );
  const source = shader.fragmentShader;
  // The frame loop drives the drops through this very object.
  expect(shader.uniforms).toHaveProperty("pitchTime", pitchSurfaceUniforms(rain).pitchTime);
  // Water stands where boots pressed the ground down; a dry pitch has none.
  // Snow at night reaches 0.37 (matchLook) and must stay below the gate.
  expect(source).toMatch(/turfPool = pitchWet < 0\.5 \? 0\.0 : smoothstep\([^;]*turfTraffic/);
  // Leaves only eat into the rim of a pool: no height or clump may open one on
  // ground that has none, nor dry out its middle.
  const rim = new Function(
    "turfPool",
    "leaf",
    "clumpTone",
    `const max = Math.max, clamp = (x, a, b) => Math.min(Math.max(x, a), b);
    return ${source.match(/turfPool = (clamp\(turfPool \* [^;]+);/)?.[1]};`,
  ) as (pool: number, leaf: { g: number }, clumpTone: number) => number;
  for (const g of [0, 0.2, 0.5, 1])
    for (const clump of [-1, -0.4, 0, 1]) {
      expect(rim(0, { g }, clump)).toBe(0);
      expect(rim(1, { g }, clump)).toBe(1);
    }
  expect(rim(0.4, { g: 0.8 }, 0.2)).toBeLessThan(rim(0.4, { g: 0.1 }, 0.2));
  // A pool drowns the leaf relief, so its mirror must win over the thin film.
  expect(source).toContain("mix(material.clearcoat * 0.25, 1.0, turfPool)");
  expect(source).toContain("material.clearcoatRoughness = mix(0.5, 0.18, turfPool)");
  // However strong the sun, its mirror stays well below a white ball.
  const glare = source.match(
    /clearcoatSpecularDirect \*= \(1\.0 - turfShade\(groundXZ\)\) \/ \(1\.0 \+ ([\d.]+) \* max/,
  );
  expect(1 / Number(glare?.[1])).toBeLessThanOrEqual(0.5);
  expect(glare?.index).toBeGreaterThan(source.lastIndexOf("RE_Direct("));
  expect(source).toContain("outgoingLight += turfLamps(groundXZ");
  // The same holds for the lamps at night: this is where the curve levels off.
  const lamp = source.match(/glare \* ([\d.]+) \/ \(1\.0 \+ glare \* ([\d.]+)\), still\)/);
  expect(Number(lamp?.[1]) / Number(lamp?.[2])).toBeLessThanOrEqual(0.4);
  // Neither a grazing lens nor a lamp overhead may divide by zero.
  expect(source).toContain("max(dot(n, v), 0.02)");
  expect(source).toContain("/ max(masked, 0.001)");
  expect(rain.transparent).toBe(false);
  rain.dispose();
});

it("keeps snow before paint and out of the normal pitch program", () => {
  const tex = new THREE.Texture();
  const options = {
    albedo: tex,
    normal: null,
    roughness: null,
    wearOpacity: 0.1,
    tint: new THREE.Color(),
    wet: 0,
    normalScale: new THREE.Vector2(),
    high: true,
    broadcastSurface: {
      fieldHalf: [57.5, 39] as const,
      shade: { edgeX: 1, edgeZ: 1, turn: 0, sideX: 1, sideZ: 1, strength: 0 },
    },
  };
  const snow = createPitchSurfaceMaterial({ ...options, snow: true });
  const dry = createPitchSurfaceMaterial(options);
  expect(snow.customProgramCacheKey()).not.toBe(dry.customProgramCacheKey());
  for (const mat of [dry, snow]) {
    const shader = {
      ...THREE.ShaderLib.standard,
      uniforms: { ...THREE.ShaderLib.standard.uniforms },
    };
    mat.onBeforeCompile(
      shader as Parameters<typeof mat.onBeforeCompile>[0],
      {} as THREE.WebGLRenderer,
    );
    const idx = shader.fragmentShader.indexOf("float snowCover");
    if (mat === snow) {
      expect(idx).toBeGreaterThan(0);
      expect(idx).toBeLessThan(shader.fragmentShader.indexOf("vec4 paint"));
    } else expect(idx).toBe(-1);
    mat.dispose();
  }
  tex.dispose();
});
