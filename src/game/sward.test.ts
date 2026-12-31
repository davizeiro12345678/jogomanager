import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectSwardCells, type SwardSelection } from "./grass-cells";
import { createSwardCell, FAR_SWARD, NEAR_SWARD, swardBladeIndices } from "./grass-tuft";
import { createSwardMaterial } from "./grass-tuft-material";
import { createPitchSurfaceMaterial, pitchSurfaceUniforms } from "./pitch-material";
import { PITCH_LINE_GLSL, PITCH_PAINT_GLSL } from "./turf-shading";

describe("ultra sward", () => {
  it.each([NEAR_SWARD, FAR_SWARD])("plants finite, grounded leaves inside a cell", (cell) => {
    const geometry = createSwardCell(cell);
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    expect(geometry.index!.count).toBe(cell.blades * swardBladeIndices(cell));
    expect(Math.max(...geometry.index!.array)).toBeLessThan(position.count);
    let lowest = Infinity;
    let highest = 0;
    for (let i = 0; i < position.count; i++) {
      const length = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
      if (Math.abs(length - 1) > 1e-3) throw new Error(`normal ${i} has length ${length}`);
      lowest = Math.min(lowest, position.getY(i));
      highest = Math.max(highest, position.getY(i));
      expect(Math.abs(position.getX(i))).toBeLessThan(cell.size * 0.5 + 0.06);
    }
    expect(lowest).toBe(0);
    // A mown professional pitch stands between about 25 and 45 mm.
    expect(highest).toBeGreaterThan(0.03);
    expect(highest).toBeLessThan(0.05);
    expect(createSwardCell(cell).getAttribute("position").array).toEqual(position.array);
    geometry.dispose();
  });

  it("selects only cells in view and drops a ring whole when capacity ends", () => {
    const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 200);
    camera.position.set(0, 1.7, 0);
    camera.lookAt(20, 0, 0);
    camera.updateMatrixWorld();
    const frustum = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    );
    const planes = new Float32Array(24);
    frustum.planes.forEach((plane, i) =>
      planes.set([plane.normal.x, plane.normal.y, plane.normal.z, plane.constant], i * 4),
    );
    const out: SwardSelection = { count: 0, reach: 0 };
    const matrices = new Float32Array(400 * 16);
    selectSwardCells(camera.position, planes, 2, 57.5, 39, 14, 400, matrices, out);
    expect(out.count).toBeGreaterThan(10);
    expect(out.reach).toBe(14);
    for (let i = 0; i < out.count; i++) expect(matrices[i * 16 + 12]!).toBeGreaterThan(-4);
    const all = out.count;
    selectSwardCells(camera.position, planes, 2, 57.5, 39, 14, 9, matrices, out);
    expect(out.count).toBeLessThanOrEqual(9);
    expect(out.count).toBeLessThan(all);
    // Leaves must already be gone where the dropped ring would have started.
    expect(out.reach).toBeLessThan(14);
    selectSwardCells({ x: NaN, y: 1, z: 0 }, planes, 2, 57.5, 39, 14, 400, matrices, out);
    expect(out.count).toBe(0);
  });
});

it("grows leaves from the tone, the wear, the water and the dry specular of their own ground", () => {
  const pitch = createPitchSurfaceMaterial({
    albedo: null,
    roughness: null,
    normal: null,
    normalScale: new THREE.Vector2(),
    wearOpacity: 0,
    tint: new THREE.Color("white"),
    wet: 0,
    high: true,
    broadcastSurface: {
      fieldHalf: [57.5, 39],
      shade: { edgeX: 45, edgeZ: 25, turn: 0, sideX: 1, sideZ: 1, strength: 0.36 },
    },
  });
  const uniforms = pitchSurfaceUniforms(pitch);
  const { material } = createSwardMaterial(uniforms);
  const programs = [pitch, material].map((entry) => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
    const shader = { uniforms: {}, vertexShader, fragmentShader };
    entry.onBeforeCompile(
      shader as unknown as Parameters<typeof entry.onBeforeCompile>[0],
      {} as THREE.WebGLRenderer,
    );
    return shader;
  });
  const [ground, leaf] = programs as [(typeof programs)[0], (typeof programs)[0]];
  // The worker swaps the tile later: both must hold the same uniform object.
  expect(ground.uniforms).toHaveProperty("turfTile", uniforms.turfTile);
  expect(leaf.uniforms).toHaveProperty("turfTile", uniforms.turfTile);
  expect(leaf.vertexShader).toContain("textureLod(turfTile");
  for (const { fragmentShader } of programs)
    expect(fragmentShader).toContain("material.specularF90 = mix(0.25, 0.42, pitchWet)");
  // Neither may ask for the shadow map: the undef has to come before any chunk
  // that looks for it, in both stages, or their varyings would not match.
  for (const { vertexShader, fragmentShader } of programs)
    for (const source of [vertexShader, fragmentShader]) {
      const at = source.indexOf("#include <common>\n#undef USE_SHADOWMAP\n");
      expect(at).toBeGreaterThan(-1);
      expect(source.slice(0, at)).not.toMatch(/shadow/i);
      expect(source).not.toContain("turfShadowCover");
    }
  expect(THREE.ShaderChunk.common).not.toContain("USE_SHADOWMAP");
  // A leaf carries the very clumps of the ground and is as bright on average:
  // any other share would draw a ring where the leaves end.
  const clump = Number(
    ground.fragmentShader.match(/leafTone \* 0\.62 \+ clumpTone \* ([\d.]+)\)/)![1],
  );
  const [least, tile, patch] = leaf.vertexShader
    .match(
      /ground \*= ([\d.]+) \+ ([\d.]+) \* textureLod[^;]*?\+ ([\d.]+) \* textureLod\(turfTile, turfClump/,
    )!
    .slice(1)
    .map(Number) as [number, number, number];
  expect(patch).toBeCloseTo(2 * clump, 9);
  expect(least + (tile + patch) / 2).toBeCloseTo(1, 9);
  // Soil shows between them as the match opens it, on both.
  const soil = leaf.vertexShader.match(
    /0\.052\), turfTraffic \* \(([\d.]+) \+ ([\d.]+) \* pitchPlayed\)/,
  )!;
  expect(Number(soil[1])).toBeLessThan(Number(soil[2]));
  pitch.dispose();
  material.dispose();
});

it("lays one snow field on ground and leaves, swept clean along the painted lines", () => {
  const snowy = (lean: boolean) =>
    createPitchSurfaceMaterial({
      wearOpacity: 0,
      tint: new THREE.Color("white"),
      wet: 0.25,
      snow: true,
      high: true,
      broadcastSurface: {
        fieldHalf: [57.5, 39] as const,
        shade: { edgeX: 45, edgeZ: 25, turn: 0, sideX: 1, sideZ: 1, strength: 0 },
        lean,
      },
    });
  const compile = (entry: THREE.Material) => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
    const shader = { uniforms: {}, vertexShader, fragmentShader };
    entry.onBeforeCompile(
      shader as unknown as Parameters<typeof entry.onBeforeCompile>[0],
      {} as THREE.WebGLRenderer,
    );
    return shader;
  };
  const pitch = snowy(false);
  const low = snowy(true);
  const { material: leaves } = createSwardMaterial(pitchSurfaceUniforms(pitch), true);
  const { material: dry } = createSwardMaterial(pitchSurfaceUniforms(pitch), false);
  const ground = compile(pitch).fragmentShader;
  const leaf = compile(leaves).vertexShader;
  // The same depth at the same place: a leaf cannot stand green in a white patch.
  expect(ground).toContain("float lineEdge = pitchLineEdge(groundXZ.x, groundXZ.y);");
  expect(ground).toContain("turfSnow(groundXZ, lineEdge,");
  expect(leaf).toContain("turfSnow(root, pitchLineEdge(root.x, root.y)");
  expect(leaf).toContain("(1.0 - 0.6 * buried)");
  expect(leaf).not.toContain("@");
  expect(compile(dry).vertexShader).not.toMatch(/buried|@/);
  // Nothing whitens the strip that carries the orange paint, veil included.
  expect(ground).toMatch(/mix\(0\.\d+ \* \(1\.0 - swept\), 1\.0/);
  // One text for every preset, swept along the same lines. The low one reads
  // its drifts from the stored field, which turf-field.test.ts covers.
  expect(compile(low).fragmentShader).toBe(ground);
  expect(ground.indexOf("float snowCover")).toBeLessThan(ground.indexOf("vec4 paint"));
  for (const material of [pitch, low, leaves, dry]) material.dispose();
});

/** The GLSL is scalar arithmetic only, so the shader source itself is executed. */
const lineEdge = new Function(
  "px",
  "pz",
  `const { abs, max, min, sqrt } = Math;${PITCH_LINE_GLSL.replace(/float pitchLineEdge\(.*\{/, "")
    .replace(/\}\s*$/, "")
    .replaceAll("float ", "let ")}`,
) as (x: number, z: number) => number;

type Ground = { x: number; y: number };
const paint = new Function(
  "pitchLineEdge",
  "xz",
  "dx",
  "dy",
  "edge",
  "ragged",
  `const { abs, max, min } = Math;
  const dot = (a, b) => a.x * b.x + a.y * b.y, length = (a) => Math.hypot(a.x, a.y);
  ${PITCH_PAINT_GLSL.replace(/float pitchPaint\(.*\{/, "")
    .replace(/\}\s*$/, "")
    .replace(/\b(?:float|vec2) (?=\w+ =)/g, "let ")}`,
) as (
  edge: typeof lineEdge,
  xz: Ground,
  dx: Ground,
  dy: Ground,
  distance: number,
  ragged: number,
) => number;
const paintAt = (x: number, z: number, dx: Ground, dy: Ground) =>
  paint(lineEdge, { x, y: z }, dx, dy, lineEdge(x, z), 0);

describe("painted lines", () => {
  it("keeps a far line unbroken however a pixel straddles it", () => {
    // Seen from behind the goal, one pixel covers 5 cm across and 1.2 m in depth.
    const [dx, dy] = [
      { x: 0, y: 0.05 },
      { x: 1.2, y: 0 },
    ];
    for (let step = 0; step <= 200; step++) {
      const phase = (step / 200 - 0.5) * 1.2;
      // Rows of pixels share the line; together they must show all of it.
      const rows = [-1, 0, 1].map((row) => paintAt(phase + row * 1.2, 20, dx, dy));
      const light = rows.reduce((sum, value) => sum + value, 0);
      expect(light, `phase ${phase}`).toBeGreaterThan(0.13);
      expect(light, `phase ${phase}`).toBeLessThan(0.23);
    }
  });

  it("stays crisp up close and paints nothing beside the line", () => {
    const [dx, dy] = [
      { x: 0.002, y: 0 },
      { x: 0, y: 0.002 },
    ];
    expect(paintAt(0, 20, dx, dy)).toBe(1);
    expect(paintAt(0.055, 20, dx, dy)).toBe(1);
    expect(paintAt(0.065, 20, dx, dy)).toBe(0);
    expect(paintAt(41.5, 0, dx, dy)).toBe(1);
    expect(paintAt(20, 15, { x: 1.2, y: 0 }, { x: 0, y: 0.05 })).toBe(0);
    for (const flat of [{ x: 0, y: 0 }]) expect(paintAt(0, 20, flat, flat)).toBe(1);
  });

  it.each([
    ["halfway line", 0, 20],
    ["touch line", 30, 34],
    ["goal line", 52.5, 10],
    ["centre circle", 9.15, 0],
    ["centre spot", 0.05, 0.05],
    ["penalty area front", 36, 10],
    ["penalty area side", 45, 20.16],
    ["goal area front", 47, 5],
    ["penalty spot", 41.5, 0],
    ["penalty arc", 41.5 - 9.15, 0],
  ])("paints the %s on both halves", (_name, x, z) => {
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) expect(lineEdge(sx * x, sz * z)).toBeLessThan(0);
  });

  it.each([
    ["open midfield", 20, 15],
    ["arc inside the area", 41.5 + 9.15, 0.6],
    ["halfway line past the touch line", 0, 36],
    ["behind the goal", 56, 3],
  ])("leaves %s unpainted", (_name, x, z) => {
    expect(lineEdge(x, z)).toBeGreaterThan(0.1);
  });

  it("paints lines 12 cm wide", () => {
    expect(lineEdge(0.059, 20)).toBeLessThan(0);
    expect(lineEdge(0.061, 20)).toBeGreaterThan(0);
  });
});

it("lights a leaf like the ground under it, once for the whole leaf", () => {
  const compiled = (wet: number) => {
    const pitch = createPitchSurfaceMaterial({
      albedo: null,
      roughness: null,
      normal: null,
      normalScale: new THREE.Vector2(),
      wearOpacity: 0,
      tint: new THREE.Color("white"),
      wet,
      high: true,
      broadcastSurface: {
        fieldHalf: [57.5, 39],
        shade: { edgeX: 45, edgeZ: 25, turn: 0, sideX: 1, sideZ: 1, strength: 0.36 },
      },
    });
    const { material } = createSwardMaterial(pitchSurfaceUniforms(pitch));
    const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
    const shader = { uniforms: {}, vertexShader, fragmentShader };
    material.onBeforeCompile(
      shader as unknown as Parameters<typeof material.onBeforeCompile>[0],
      {} as THREE.WebGLRenderer,
    );
    const main = (source: string) => source.slice(source.indexOf("void main()"));
    return {
      pitch,
      material,
      vertex: main(shader.vertexShader),
      fragment: main(shader.fragmentShader),
    };
  };
  const dry = compiled(0);
  // Every vertex of a leaf stands on one root, so one answer serves its pixels.
  expect(dry.vertex).toContain("vShade = turfLightField(root);");
  expect(dry.fragment).not.toContain("turfLightField(");
  expect(dry.fragment).toContain("outgoingLight *= vShade;");
  expect(dry.fragment).toContain("irradiance += iblIrradiance;");
  const matte = (material: THREE.Material) =>
    Object.fromEntries(
      Object.entries(material.defines ?? {}).filter(([name]) => name.startsWith("TURF_")),
    );
  expect(matte(dry.material)).toEqual(matte(dry.pitch));
  expect(matte(dry.material)).toHaveProperty("TURF_MATTE");
  // Rain keeps its mirror on the leaves as it does on the ground.
  const rain = compiled(0.8);
  expect(matte(rain.material)).toEqual({});
  expect(rain.pitch).toBeInstanceOf(THREE.MeshPhysicalMaterial);
});
