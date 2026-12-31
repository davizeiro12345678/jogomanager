import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { roofPitchShade, touchlineLitter } from "./broadcast-surface";
import { broadcastFraming } from "./stadium-visual-calibration";

describe("broadcast pitch direction and framing", () => {
  it("casts the roof shade in from the sunward stands and shortens it when the sun rises", () => {
    const day = roofPitchShade([52, 47, 68], [52.5, 34], 5, 0.36);
    const high = roofPitchShade([52, 92, 68], [52.5, 34], 5, 0.36);
    expect(day.edgeZ).toBeLessThan(34);
    expect(high.edgeZ).toBeGreaterThan(day.edgeZ);
    expect(day.sideZ).toBe(1);
    expect(roofPitchShade([-52, 47, -68], [52.5, 34], 5, 2)).toEqual({
      ...day,
      sideX: -1,
      sideZ: -1,
      strength: 0.52,
    });
  });

  it("keeps moving paper on both sides outside the lines", () => {
    const marks = Array.from({ length: 22 }, (_, i) => touchlineLitter(i, 34));
    expect(marks.every((z) => Math.abs(z) - 0.7 >= 34)).toBe(true);
    expect(marks.filter((z) => z < 0)).toHaveLength(11);
  });

  it("enlarges the kickoff silhouette while keeping the ball inside the visible play window", () => {
    const center = broadcastFraming(0, 0, 0, 0);
    const angularScale = (x: number, y: number, fov: number) =>
      1 / (Math.hypot(x, y) * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
    expect(
      angularScale(center.py, center.pz, center.fov) / angularScale(37, 68, 45),
    ).toBeGreaterThan(1.25);
    for (const x of [-52, 0, 52])
      for (const z of [-34, 0, 34]) {
        const f = broadcastFraming(x, z, Math.abs(x) / 52, 2);
        const camera = new THREE.PerspectiveCamera(f.fov, 16 / 10, 0.2, 500);
        camera.position.set(f.px, f.py, f.pz);
        camera.lookAt(f.lx, f.ly, f.lz);
        camera.updateMatrixWorld();
        const target = new THREE.Vector3(x, 2, z).project(camera);
        expect(Math.abs(target.x)).toBeLessThan(0.72);
        expect(Math.abs(target.y)).toBeLessThan(0.72);
      }
  });
});

it("softens an asymmetric rain puddle without coating the whole pitch", async () => {
  const { puddleWaterCoverage } = await import("./broadcast-surface");
  expect(puddleWaterCoverage(0, 0)).toBe(1);
  expect(puddleWaterCoverage(1, 0)).toBe(0);
  expect(puddleWaterCoverage(-1, 0)).toBe(0);
  expect(puddleWaterCoverage(0.69, 0)).toBeGreaterThan(0);
  expect(puddleWaterCoverage(0.69, 0)).toBeLessThan(1);
  expect(puddleWaterCoverage(0.69, 0)).not.toBe(puddleWaterCoverage(0, 0.69));
});
