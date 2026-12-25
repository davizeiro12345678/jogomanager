import { expect, it } from "vitest";
import { seamRelief } from "./ball";

it("measures the seams of the ball in metres", () => {
  const shader = { uniforms: {}, fragmentShader: "#include <bumpmap_pars_fragment>" };
  seamRelief.onBeforeCompile(shader);
  expect(shader.fragmentShader).toContain("vec3 vSigmaX = dFdx( surf_pos.xyz );");
  expect(shader.fragmentShader).toContain("vec3 vSigmaY = dFdy( surf_pos.xyz );");
});
