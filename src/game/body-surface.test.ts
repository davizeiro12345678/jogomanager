import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  applyClothSurface,
  applySkinSurface,
  CLOTH_CREASE,
  CLOTH_RELIEF,
  coveredLimb,
} from "./body-surface";
import { playerMaterials } from "./player-materials";
import { lookFor, proportionsFor, type HairStyle } from "./player-model";
import { buildSculptedFace } from "./player-sculpt";

/** Runs the patch over the shader three really compiles. */
function patched(apply: (material: THREE.Material) => void, name: "standard" | "physical") {
  const material = new THREE.MeshPhysicalMaterial();
  apply(material);
  const source = THREE.ShaderLib[name];
  const shader = {
    uniforms: { ...source.uniforms },
    vertexShader: source.vertexShader,
    fragmentShader: source.fragmentShader,
  } as Parameters<typeof material.onBeforeCompile>[0];
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  material.dispose();
  return shader;
}

describe("athlete surfaces", () => {
  it.each(["standard", "physical"] as const)("finds every anchor it patches in %s", (name) => {
    const cloth = patched((m) => applyClothSurface(m, [1, 0.5, 0, 1]), name);
    expect(cloth.uniforms["uCloth"]!.value).toEqual(new THREE.Vector4(1, 0.5, 0, 1));
    expect(cloth.vertexShader).toContain("vClothUv = uv;");
    expect(cloth.fragmentShader).toContain("float clothCrease(");
    // Roughness is still open to the stains when the creases run.
    const body = cloth.fragmentShader.slice(cloth.fragmentShader.indexOf("void main()"));
    expect(body.indexOf("float mud")).toBeGreaterThan(body.indexOf("<roughnessmap_fragment>"));
    expect(body.indexOf("float mud")).toBeLessThan(body.indexOf("<lights_physical_fragment>"));

    const skin = patched((m) => applySkinSurface(m, 1), name);
    expect(skin.uniforms["skinRainWet"]!.value).toBe(1);
    expect(skin.vertexShader).toContain("vSkinSurfaceUv = uv;");
    // The scatter replaces three's own diffuse line, not only sits beside it.
    expect(skin.fragmentShader).toContain(
      "directDiffuse += scatter * mix(vec3(1.0), sqrt(scatter)",
    );
    expect(skin.fragmentShader).not.toContain("directDiffuse += irradiance *");
    expect(skin.fragmentShader).toContain("float mottle");
  });

  it("keeps smoothstep edges in the order GLSL defines", () => {
    const sources = [
      CLOTH_CREASE,
      CLOTH_RELIEF,
      patched((m) => applyClothSurface(m, [0, 0, 0, 0]), "physical").fragmentShader,
      patched((m) => applySkinSurface(m), "physical").fragmentShader,
    ].join("\n");
    const edges = [...sources.matchAll(/smoothstep\((-?[\d.]+), ?(-?[\d.]+),/g)];
    expect(edges.length).toBeGreaterThan(6);
    for (const [, low, high] of edges) expect(Number(low)).toBeLessThan(Number(high));
  });

  it("tells a cut hair from a dark skin and a sleeve from an arm", () => {
    const skin = patched((m) => applySkinSurface(m), "standard");
    // The baked pigment alone: vColor also carries the tone of a distant athlete.
    expect(skin.vertexShader).toContain("vSkinKind.x = clamp(1.0 - color.r");
    expect(skin.fragmentShader).not.toContain("- vColor");
    const sleeve = coveredLimb(new THREE.Color("#000001"));
    expect(sleeve.r + sleeve.g + sleeve.b).toBeLessThan(0);
    expect(skin.vertexShader).toContain("step(0.0, dot(instanceColor, vec3(1.0)))");
    expect(skin.vertexShader).toContain("vColor.rgb = abs(vColor.rgb)");
  });

  it("shaves machine cuts into the scalp instead of laying a shell over it", () => {
    const base = { ...lookFor("scalp", "MF"), beard: "none" as const, hairColor: "#1a1210" };
    const kit = {
      base: "#af1830",
      detail: "#fff",
      pattern: "plain",
      shorts: "#eee",
      socks: "#eee",
    };
    const crown = (hairStyle: HairStyle) => {
      const look = { ...base, hairStyle };
      const mats = playerMaterials(look, kit as never, null, "alta");
      const face = buildSculptedFace(proportionsFor(look), look, mats, true);
      const head = face.head[0]!.geometry;
      const position = head.getAttribute("position");
      const color = head.getAttribute("color");
      let top = 0;
      for (let i = 0; i < position.count; i++) if (position.getY(i) > position.getY(top)) top = i;
      const shells = face.hair.filter((part) => part.material === mats.hair).length;
      const tone = color.getX(top);
      for (const parts of Object.values(face)) for (const part of parts) part.geometry.dispose();
      return { tone, shells };
    };
    const [bald, buzz, short] = [crown("bald"), crown("buzz"), crown("short")];
    expect([bald.shells, buzz.shells, short.shells]).toEqual([0, 0, 1]);
    // Black hair on any skin: the closer the cut, the more of the scalp shows.
    expect(buzz.tone).toBeLessThan(bald.tone);
    expect(bald.tone).toBeLessThan(0.75);
  });
});
