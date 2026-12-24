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
          else
            expect(light.standRoof.value.x - BOWL_FRONT.x).toBeCloseTo(
              light.standRoof.value.y - BOWL_FRONT.z,
              6,
            );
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

  it("dims direct and sky light of the concrete without touching its texture", () => {
    const material = standSurface(new THREE.MeshLambertMaterial(), createStandLight());
    const shader = {
      uniforms: {},
      vertexShader: "#include <common>\n#include <begin_vertex>",
      fragmentShader:
        "#include <common>\n#include <lights_fragment_begin>\n#include <lights_fragment_end>",
    } as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.vertexShader).toContain("USE_INSTANCING");
    expect(shader.fragmentShader).toContain("standLight(vStand)");
    expect(shader.fragmentShader).toContain("indirectDiffuse *= vStandLight.y");
    expect(shader.uniforms).toHaveProperty("standSun");
  });
});
