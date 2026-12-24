import * as THREE from "three";
import { afterEach, describe, expect, it } from "vitest";
import { tightenGlsl } from "../../scripts/compact-shader-source";
import { seamRelief } from "@/components/game/stadium/textures/ball";
import { applySkinSurface } from "./body-surface";
import { roofPitchShade } from "./broadcast-surface";
import { matchLighting } from "./match-lighting";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { setStandShade, STAND_SHADE_GLSL, standShadeUniforms, underStands } from "./stand-shade";
import { TURF_SHADING_GLSL } from "./turf-shading";

type Shader = Parameters<THREE.Material["onBeforeCompile"]>[0];

/** The program a material asks for, from the engine text as it is right now. */
function program(material: THREE.Material): string {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.physical;
  const shader = { uniforms: {}, vertexShader, fragmentShader } as Shader;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader.vertexShader + shader.fragmentShader;
}

const tight = (text: string) => tightenGlsl([text])[0]!;

/** Runs `read` over the engine text of the published build, without its spaces. */
function published<T>(read: () => T): T {
  const chunks = THREE.ShaderChunk as Record<string, string>;
  const authored = { ...chunks };
  for (const name of Object.keys(chunks)) chunks[name] = tight(chunks[name]!);
  try {
    return read();
  } finally {
    Object.assign(chunks, authored);
  }
}

/** The shader's own arithmetic, for a point of the world. */
function standLight(x: number, y: number, z: number): number {
  const { standEdge, standSun } = standShadeUniforms;
  const roof = [
    (x - y * standSun.value.x) * standEdge.value.z - standEdge.value.x,
    (z - y * standSun.value.y) * standEdge.value.w - standEdge.value.y,
  ].map((metres) => THREE.MathUtils.smoothstep(metres, -0.6, 0.6));
  return 1 - Math.max(...roof) * standSun.value.z;
}

afterEach(() => setStandShade());

describe("shade of the stands on the people below", () => {
  it("starts where the grass draws it and climbs a body feet first", () => {
    setStandShade("dia", "seco", 14);
    const { keyPosition, standShade } = matchLighting("dia", "seco", false);
    const { edgeZ, sideZ } = roofPitchShade(keyPosition, [FIELD_X, FIELD_Z], 14, standShade);
    const line = edgeZ * sideZ;
    expect(standLight(0, 0, line - sideZ)).toBe(1);
    expect(standLight(0, 0, line + sideZ)).toBe(0);
    // One metre inside the edge the boots are dark and a head at 1.9 m is lit.
    expect(standLight(0, 1.9, line + sideZ)).toBe(1);
  });

  it("shades the ground in the tint of the turf", () => {
    const tint = /const vec3 standTint = (vec3\([^)]*\));/.exec(STAND_SHADE_GLSL)![1]!;
    expect(TURF_SHADING_GLSL).toContain(`mix(vec3(1.0), ${tint},`);
  });

  it("follows the light of the match and leaves every other scene alone", () => {
    setStandShade("entardecer", "chuva", 9);
    expect(standShadeUniforms.standSun.value.z).toBeCloseTo(0.24);
    setStandShade("noite", "seco", 14);
    expect(standLight(FIELD_X, 0, FIELD_Z)).toBe(1);
    setStandShade("dia", "seco", 14);
    setStandShade();
    expect(standLight(FIELD_X, 0, FIELD_Z)).toBe(1);
  });

  it("dims only the key light and keeps the surface a material already had", () => {
    const material = new THREE.MeshPhysicalMaterial();
    applySkinSurface(material);
    const key = material.customProgramCacheKey();
    underStands(material);
    expect(material.customProgramCacheKey()).toContain(key);
    const source = program(material);
    expect(source).toContain("if (UNROLLED_LOOP_INDEX == 0) directLight.color *=");
    expect(source.split("float standLight(")).toHaveLength(2);
    expect(source).toContain("vec3 scatter");
    const plain = new THREE.MeshBasicMaterial();
    expect(underStands(plain).onBeforeCompile).toBe(THREE.Material.prototype.onBeforeCompile);
  });

  it("patches the published build at the same places as this one", () => {
    const skin = new THREE.MeshPhysicalMaterial();
    applySkinSurface(skin);
    const ball = Object.assign(new THREE.MeshPhysicalMaterial(), seamRelief);
    const cloth = underStands(new THREE.MeshPhysicalMaterial());
    for (const material of [skin, ball, cloth]) {
      const here = program(material);
      expect(here).not.toBe(program(new THREE.MeshPhysicalMaterial()));
      expect(tight(published(() => program(material)))).toBe(tight(here));
    }
  });
});
