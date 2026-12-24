import { expect, it } from "vitest";
import * as THREE from "three";
import { lightNetCords, NET_ALPHA_TEST } from "./goal-net-material";

it("keeps a far net as a haze and lights its cords from the lamp", () => {
  const material = new THREE.MeshStandardMaterial();
  lightNetCords(material);
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
  const shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(
    shader as unknown as THREE.WebGLProgramParametersWithUniforms,
    {} as THREE.WebGLRenderer,
  );
  // Without a mask the material keeps its own opacity; with one, distance
  // trades crisp cords for their share of the pixel.
  expect(shader.fragmentShader).toContain("#ifdef USE_ALPHAMAP\n  // Crisp cords up close");
  expect(shader.fragmentShader).toContain("fwidth(vAlphaMapUv)");
  expect(shader.fragmentShader).not.toContain("#include <alphamap_fragment>");
  // A scene without a key light must still compile.
  expect(shader.fragmentShader).toMatch(/#if NUM_DIR_LIGHTS > 0\s[^#]*directionalLights\[0\]/);
  // A cord thinner than a pixel covers little of it and must survive the test.
  expect(NET_ALPHA_TEST).toBeLessThan(0.05);
  material.dispose();
});
