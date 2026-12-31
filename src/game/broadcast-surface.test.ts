import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { roofPitchShade, touchlineLitter } from "./broadcast-surface";
import { BOWL_FRONT, pressBox } from "./stadium-bowl-layout";
import { stadiumRoofEdge, sunwardEdge } from "./stadium-structure";
import { broadcastFraming } from "./stadium-visual-calibration";

describe("broadcast pitch direction and framing", () => {
  it("casts the roof shade in from the sunward stands and shortens it when the sun rises", () => {
    const roof = sunwardEdge(5, true);
    const day = roofPitchShade([52, 47, 68], roof, 0.36);
    const high = roofPitchShade([52, 92, 68], roof, 0.36);
    expect(day.edgeZ).toBeLessThan(34);
    expect(high.edgeZ).toBeGreaterThan(day.edgeZ);
    expect(day.sideZ).toBe(1);
    expect(roofPitchShade([-52, 47, -68], roof, 2)).toEqual({
      ...day,
      sideX: -1,
      sideZ: -1,
      strength: 1,
    });
  });

  it("draws the shade of the building that stands there, roofed or open", () => {
    for (const rings of [4, 9, 13]) {
      const roof = sunwardEdge(rings, true);
      const front = stadiumRoofEdge(rings);
      expect([roof.x, roof.z]).toEqual([front.x, front.z]);
      // The sun has to clear the top of the fascia, not the underside.
      expect(roof.y - front.y).toBeCloseTo(0.93, 6);
      const roofed = roofPitchShade([52, 47, 68], roof, 1);
      const open = roofPitchShade([52, 47, 68], sunwardEdge(rings, false), 1);
      // A roof reaches in over the rows; an open ground only has its back.
      expect(roofed.edgeZ).toBeLessThan(open.edgeZ - 5);
      expect(roofed.edgeX).toBeLessThan(open.edgeX - 5);
      // The ray that grazes the edge lands exactly where the shade begins.
      expect(roof.z - roof.y * (68 / 47)).toBeCloseTo(roofed.edgeZ, 6);
    }
  });

  it("measures the stand that is drawn, not a tier or a corner it lacks", () => {
    // From nine rings the modelled bowl hangs a balcony; the boxes never do.
    expect(sunwardEdge(9, false).y - sunwardEdge(9, false, false).y).toBeGreaterThan(2);
    for (const rings of [4, 7]) {
      const [bowl, boxes] = [sunwardEdge(rings, false), sunwardEdge(rings, false, false)];
      expect(Math.abs(bowl.y - boxes.y)).toBeLessThan(0.2);
      expect(bowl.turn).toBeGreaterThan(10);
      expect(boxes.turn).toBe(0);
    }
    // At dusk the sun is steeper than the rake: the front row shades first.
    const dusk = roofPitchShade([76, 42, 38], sunwardEdge(7, false, false), 1);
    expect(dusk.edgeZ).toBeCloseTo(BOWL_FRONT.z - 3.2 * (38 / 42), 6);
  });

  it("lets the press rooms shade the touchlines and never the goal lines", () => {
    const key = [60, 50, 52] as const;
    for (const modelled of [true, false])
      for (const rings of [4, 6, 9, 11, 14]) {
        const wall = roofPitchShade(key, sunwardEdge(rings, false, modelled), 1);
        const shade = roofPitchShade(key, sunwardEdge(rings, false, modelled, true), 1);
        const box = pressBox(rings, modelled);
        const [top, front] = [box.y + box.height / 2, box.z - box.depth / 2];
        // The ray over the front of the rooms lands where the shade begins.
        expect(shade.edgeZ).toBeCloseTo(front - top * (52 / 50), 6);
        expect(shade.edgeZ).toBeLessThan(wall.edgeZ - 1);
        expect(shade.edgeX).toBe(wall.edgeX);
      }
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
