import * as THREE from "three";
import { describe, expect, it } from "vitest";

import { applyFlagCloth, flagAccent, flagGeometry } from "./crowd-flag-cloth";

const contrast = (a: THREE.Color, b: THREE.Color) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);

describe("supporters' flag cloth", () => {
  it("keeps the club's second colour when it is readable on the cloth", () => {
    expect(flagAccent("#c8102e", "#111111").getHexString()).toBe("111111");
    expect(flagAccent("#006437", "#ffffff").getHexString()).toBe("ffffff");
  });
  it("never leaves a plain card when both club colours match", () => {
    for (const cloth of ["#c8102e", "#ffffff", "#000000", "#0a3d91", "#ffd400"])
      expect(contrast(new THREE.Color(cloth), flagAccent(cloth, cloth))).toBeGreaterThan(0.3);
  });
  it("ties every cloth to a pole that no fold or droop can move", () => {
    const flag = flagGeometry();
    const uv = flag.getAttribute("uv");
    const position = flag.getAttribute("position");
    let pole = 0;
    for (let i = 0; i < uv.count; i++)
      if (uv.getX(i) < 0) {
        pole++;
        expect(Math.abs(position.getX(i) + 1.2)).toBeLessThan(0.03);
      }
    expect(pole).toBe(24);
    expect(flag.index!.count / 3).toBe(144);
    flag.dispose();
  });
  it("patches every shader hook it relies on in the installed three version", () => {
    const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
    const shader = { uniforms: {} as Record<string, unknown>, vertexShader, fragmentShader };
    const time = { value: 0 };
    applyFlagCloth(shader, {
      time,
      wind: { value: 0.3 },
      cheer: { value: new THREE.Vector2() },
    });
    expect(shader.uniforms["uTime"]).toBe(time);
    expect(shader.vertexShader).toContain("objectNormal = normalize(vec3(-flagSlopeX");
    expect(shader.vertexShader).toContain("transformed.z += flagLift;");
    expect(shader.fragmentShader).toContain("vFlagAccent, flagMix) * vFlagFold;");
    // The normal has to be declared before the vertex position reads the lift.
    expect(shader.vertexShader.indexOf("flagLift = flagAmp")).toBeLessThan(
      shader.vertexShader.indexOf("transformed.z += flagLift;"),
    );
  });
});
