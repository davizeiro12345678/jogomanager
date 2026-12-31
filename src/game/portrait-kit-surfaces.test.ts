import { describe, expect, it } from "vitest";
import { anatomicalSection, clothSurface, tailoredJerseySurface } from "./rig-geometry";
import { lookFor, proportionsFor } from "./player-model";
import { faceMorphology } from "./player-morphology";
import { sculptedHead } from "./player-sculpt";

describe("portrait and broadcast surface art", () => {
  it("shades the shirt side panels without tinting the sponsor area or splitting the UV seam", () => {
    const rings = Array.from({ length: 7 }, (_, i) => ({ y: i / 6, width: 0.22, depth: 0.14 }));
    const mesh = anatomicalSection(rings, 40, 1, false);
    const indexCount = mesh.index!.count;
    const v = mesh.getAttribute("uv");
    clothSurface(tailoredJerseySurface(mesh, 0.3), 0);
    const pigment = mesh.getAttribute("color");
    const at = (x: number) =>
      Array.from({ length: v.count }, (_, i) => i).find(
        (i) => Math.abs(v.getX(i) - x) < 0.001 && Math.abs(v.getY(i) - 0.5) < 0.001,
      )!;
    expect(pigment.getX(at(0.25))).toBeLessThan(pigment.getX(at(0)) - 0.04);
    expect(pigment.getX(at(0))).toBeGreaterThan(0.98);
    expect(pigment.getX(at(0))).toBe(pigment.getX(at(1)));
    expect(mesh.index!.count).toBe(indexCount);
    mesh.dispose();
  });

  it("deepens the seeded nostril pigment within the skin color budget", () => {
    const look = lookFor("studio-portrait", "MF");
    const body = proportionsFor(look);
    const mesh = sculptedHead(body, look.seed);
    const shape = faceMorphology(look.seed);
    const p = mesh.getAttribute("position");
    const c = mesh.getAttribute("color");
    const alarX = shape.noseDeviation + shape.noseWidth * 0.62;
    let distance = Infinity;
    let point = -1;
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) <= 0) continue;
      const target = Math.hypot(p.getX(i) / body.headW - alarX, p.getY(i) / body.headR + 0.302);
      if (target < distance) {
        distance = target;
        point = i;
      }
    }
    expect(distance).toBeLessThan(0.03);
    expect(c.getX(point)).toBeLessThan(0.94);
    expect(c.getX(point)).toBeGreaterThanOrEqual(0.8);
    mesh.dispose();
  });
});
