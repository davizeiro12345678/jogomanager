import { expect, it } from "vitest";
import * as THREE from "three";
import { createPitchSurfaceMaterial, pitchSurfaceUniforms } from "./pitch-material";

it("separates native and merged shader programs even with identical cached maps", () => {
  const texture = new THREE.Texture();
  const options = {
    albedo: texture,
    roughness: texture,
    normal: texture,
    normalScale: new THREE.Vector2(0.4, 0.4),
    wear: texture,
    markings: texture,
    wearOpacity: 0.2,
    tint: new THREE.Color("white"),
    wet: 0.9,
    high: true,
  };
  const merged = createPitchSurfaceMaterial({ ...options, mergeLayers: true });
  const native = createPitchSurfaceMaterial({ ...options, mergeLayers: false });
  expect(merged.customProgramCacheKey()).not.toBe(native.customProgramCacheKey());
  expect(native.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
  const source = THREE.ShaderLib.physical;
  const shader = {
    uniforms: { ...source.uniforms },
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
  };
  merged.onBeforeCompile(
    shader as Parameters<typeof merged.onBeforeCompile>[0],
    {} as THREE.WebGLRenderer,
  );
  expect(shader.fragmentShader).toContain("pitchPaintCoverage");
  expect(source.fragmentShader).not.toContain("pitchPaintCoverage");
  const equivalent = createPitchSurfaceMaterial(options);
  expect(merged.customProgramCacheKey()).toBe(equivalent.customProgramCacheKey());
  equivalent.dispose();
  merged.dispose();
  native.dispose();
  texture.dispose();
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
    wear: map,
    markings: map,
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
  const native = createPitchSurfaceMaterial({ ...options, mergeLayers: false });
  expect(native.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
  native.dispose();
  dry.dispose();
  rain.dispose();
  expect(disposed).toBe(false);
  map.dispose();
});

it("keeps dry mowing response and reuses paint coverage across colour, roughness and normal", () => {
  const texture = new THREE.Texture();
  const material = createPitchSurfaceMaterial({
    albedo: texture,
    roughness: texture,
    normal: texture,
    normalScale: new THREE.Vector2(0.4, 0.4),
    wear: texture,
    markings: texture,
    microRoughness: texture,
    wearOpacity: 0.2,
    tint: new THREE.Color("white"),
    wet: 0,
    high: true,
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
  expect(shader.fragmentShader.match(/texture2D\(pitchMarkings,/g)).toHaveLength(1);
  expect(shader.fragmentShader.match(/texture2D\(pitchWear,/g)).toHaveLength(1);
  expect(shader.fragmentShader).toContain("soil.a * pitchWearOpacity");
  expect(shader.fragmentShader).toContain("pitchPaintCoverage * 0.6");
  expect(shader.fragmentShader).toContain("material.clearcoat *= mix(0.28, 0.9");
  expect(shader.fragmentShader).toContain("material.clearcoat *= 1.0 - pitchPaintCoverage * 0.45");
  expect(shader.uniforms).toHaveProperty("pitchWet", { value: 0 });
  expect(material.roughnessMap).toBe(texture);
  material.dispose();
  texture.dispose();
});

it("uses one fine fibre sample for high-tier diffuse and roughness without tinting painted lines", () => {
  const texture = new THREE.Texture();
  const material = createPitchSurfaceMaterial({
    albedo: texture,
    roughness: texture,
    microRoughness: texture,
    normal: texture,
    normalScale: new THREE.Vector2(0.42, 0.42),
    markings: texture,
    wear: texture,
    wearOpacity: 0.2,
    tint: new THREE.Color("white"),
    wet: 0,
    high: true,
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
  expect(shader.fragmentShader.match(/texture2D\(pitchDetailRoughness,/g)).toHaveLength(1);
  expect(shader.fragmentShader).toContain(
    "diffuseColor.rgb *= mix(vec3(0.88, 0.91, 0.89), vec3(1.12, 1.09, 1.11), contrastFibre)",
  );
  expect(shader.fragmentShader).toContain("roughnessFactor *= mix(0.82, 1.0, contrastFibre)");
  expect(shader.fragmentShader.indexOf("diffuseColor.rgb *= mix(vec3(0.88")).toBeLessThan(
    shader.fragmentShader.indexOf("vec4 paint"),
  );
  material.dispose();
  texture.dispose();
});

it("fades subpixel turf fibre detail instead of shimmering at broadcast distance", () => {
  const map = new THREE.Texture();
  const mat = createPitchSurfaceMaterial({
    albedo: map,
    roughness: map,
    microRoughness: map,
    normal: map,
    normalScale: new THREE.Vector2(0.4, 0.4),
    markings: null,
    wear: null,
    wearOpacity: 0.2,
    tint: new THREE.Color("white"),
    wet: 0,
    high: true,
  });
  const source = THREE.ShaderLib.standard;
  const shader = {
    uniforms: { ...source.uniforms },
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
  };
  mat.onBeforeCompile(
    shader as Parameters<typeof mat.onBeforeCompile>[0],
    {} as THREE.WebGLRenderer,
  );
  expect(shader.fragmentShader).toContain("fwidth(pitchFibreUv)");
  expect(shader.fragmentShader).toContain("mix(0.5, pitchFibreSample, pitchFibreVisibility)");
  expect(shader.fragmentShader.match(/texture2D\(pitchDetailRoughness,/g)).toHaveLength(1);
  mat.dispose();
  map.dispose();
});

it("preserves the requested turf tint when albedo is unavailable", () => {
  const tint = new THREE.Color("#80b090");
  const before = tint.clone();
  const material = createPitchSurfaceMaterial({
    albedo: null,
    roughness: null,
    normal: null,
    normalScale: new THREE.Vector2(0.4, 0.4),
    markings: null,
    wear: null,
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
      markings: null,
      wear: map,
      wearOpacity: invalid,
      tint: new THREE.Color("white"),
      wet: invalid,
      high: true,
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
    markings: null,
    wear: null,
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
  const native = createPitchSurfaceMaterial({ ...fallback, broadcastSurface, mergeLayers: false });
  expect(material.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
  expect(native.onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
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
  [material, plain, native].forEach((entry) => entry.dispose());
});

it("floods worn turf and mirrors the lamps inside the pitch program, with no water layer", () => {
  const rain = createPitchSurfaceMaterial({
    albedo: null,
    roughness: null,
    normal: null,
    normalScale: new THREE.Vector2(),
    markings: null,
    wear: null,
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
    wear: null,
    markings: tex,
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
