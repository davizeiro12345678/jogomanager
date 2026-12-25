import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BOWL_FRONT, bowlLayout } from "./stadium-bowl-layout";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { stadiumRoofEdge } from "./stadium-structure";
import { aimStandLight, createStandLight, standSurface } from "./stadium-stand-light";

describe("stand light", () => {
  it("follows the match light and the shape of every ground", () => {
    const light = createStandLight();
    for (const time of ["dia", "entardecer", "noite"] as const)
      for (const covered of [true, false])
        for (const rings of [4, 6, 9, 11, 16]) {
          aimStandLight(light, rings, covered, time);
          const { x, y, z, w } = light.standSun.value;
          expect(Math.hypot(x, y, z)).toBeCloseTo(1, 6);
          expect(w).toBe(time === "noite" ? 1 : 0);
          // The shader divides by both horizontal parts of the sun's direction.
          expect(Math.min(Math.abs(x), Math.abs(z))).toBeGreaterThan(0.1);
          const { topY, rows, lowerRows, maxOffset } = bowlLayout(rings);
          expect(light.standRoof.value.z).toBeGreaterThan(topY + 1);
          expect(light.standRoof.value.x).toBeGreaterThan(BOWL_FRONT.x);
          const roof = stadiumRoofEdge(rings);
          if (covered)
            expect(light.standRoof.value.toArray().slice(0, 3)).toEqual(Object.values(roof));
          else {
            const wall = light.standRoof.value.x - BOWL_FRONT.x;
            expect(wall).toBeCloseTo(light.standRoof.value.y - BOWL_FRONT.z, 6);
            // The cap of the parapet is 0.3 m deep and lies in the open sun.
            expect(wall).toBeGreaterThan(maxOffset + 0.3);
          }
          // The roof covers the last rows of every ground and never the pitch.
          expect(roof.x - BOWL_FRONT.x).toBeLessThan(maxOffset);
          expect(Math.min(roof.x - FIELD_X, roof.z - FIELD_Z)).toBeGreaterThan(8);
          const balcony = rows[lowerRows];
          expect(light.standBalcony.value.y < 1e3).toBe(Boolean(balcony));
          if (balcony) expect(light.standBalcony.value.y).toBeGreaterThan(rows[lowerRows - 1]!.y);
        }
  });

  it("softens the edge of the shade under an overcast sky and wets the concrete", () => {
    const light = createStandLight();
    aimStandLight(light, 11, true, "dia", "seco", 0);
    expect(light.standRoof.value.w).toBe(1);
    aimStandLight(light, 11, true, "dia", "chuva", 0.8);
    expect(light.standRoof.value.w).toBeLessThan(0.3);
    expect(light.standWet.value).toBe(0.8);
  });

  it("keeps the roof's shade off the low tier, whose pitch does not draw it", () => {
    const light = createStandLight();
    const roofed = createStandLight();
    aimStandLight(roofed, 4, true, "dia", "seco", 0.8, false);
    aimStandLight(light, 4, true, "dia", "seco", 0.8, false, true);
    // The edge that hides the sky moves behind the last row, and the sun softens.
    expect(light.standRoof.value.x).toBeGreaterThan(roofed.standRoof.value.x + 3);
    expect(light.standRoof.value.w).toBeLessThan(roofed.standRoof.value.w);
    expect(light.standSun.value).toEqual(roofed.standSun.value);
    expect(light.standWet.value).toBe(0);
    aimStandLight(light, 4, false, "dia", "seco", 0.8, false, true);
    expect(light.standWet.value).toBe(0.8);
  });
  it("hangs no balcony over boxed terraces, which are a single slope", () => {
    const light = createStandLight();
    aimStandLight(light, 9, true, "dia", "seco", 0, false);
    expect(light.standBalcony.value.toArray()).toEqual([1e3, 1e3]);
  });

  it("patches every hook it relies on in the installed three version", () => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
    const material = standSurface(new THREE.MeshLambertMaterial(), createStandLight(), true);
    const shader = {
      uniforms: {},
      vertexShader,
      fragmentShader,
    } as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(material.defines).toHaveProperty("STAND_CONCRETE");
    expect(shader.vertexShader).toContain("vStand = (modelMatrix * standAt).xyz;");
    expect(shader.fragmentShader).toContain("indirectDiffuse *= vStandLight.y");
    expect(shader.uniforms).toHaveProperty("standSun");
    // Rain has to reach the colour before the material takes its copy of it.
    const at = (text: string) => {
      const index = shader.fragmentShader.indexOf(text);
      expect(index, text).toBeGreaterThan(0);
      return index;
    };
    expect(at("standJoint *")).toBeLessThan(at("0.45 * standRain"));
    expect(at("0.45 * standRain")).toBeLessThan(at("#include <lights_lambert_fragment>"));
    expect(at("vec2 vStandLight =")).toBeLessThan(at("directDiffuse *= vStandLight.x"));
  });
});
