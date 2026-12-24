import { MeshBasicMaterial, MeshStandardMaterial, Scene, type Material } from "three";
import { describe, expect, it } from "vitest";
import { honourMaterialEnvironment } from "./material-environment";

const draw = (material: Material, scene: Scene) =>
  material.onBeforeRender(
    ...([undefined, scene, undefined, undefined, undefined, undefined] as unknown as Parameters<
      Material["onBeforeRender"]
    >),
  );

describe("material reflection strength", () => {
  it("lights each material of the match with the strength it declares", () => {
    const scene = new Scene();
    const release = honourMaterialEnvironment(scene);
    for (const envMapIntensity of [0.18, 0.48, 0.8]) {
      draw(new MeshStandardMaterial({ envMapIntensity }), scene);
      expect(scene.environmentIntensity).toBe(envMapIntensity);
    }
    draw(new MeshBasicMaterial(), scene);
    expect(scene.environmentIntensity).toBe(1);
    release();
  });

  it("leaves other canvases alone and gives the scene back untouched", () => {
    const other = new Scene();
    const match = new Scene();
    const release = honourMaterialEnvironment(match);
    expect(match.environmentIntensity).toBeLessThan(1);
    const hair = new MeshStandardMaterial({ envMapIntensity: 0.18 });
    draw(hair, other);
    expect(other.environmentIntensity).toBe(1);
    release();
    draw(hair, match);
    expect(match.environmentIntensity).toBe(1);
  });
});
