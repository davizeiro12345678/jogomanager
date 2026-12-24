import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { matchLighting } from "@/game/match-lighting";

import { cloudDensity, shadeClouds } from "./cloud-field";

describe("deterministic seamless sky atlas", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it.each([
    ["dia", false, 0],
    ["entardecer", false, 160],
    ["noite", false, 900],
    ["dia", true, 0],
    ["entardecer", true, 0],
    ["noite", true, 0],
  ] as const)(
    "repeats every cloud across the seam (%s, overcast=%s)",
    async (time, overcast, starCount) => {
      const layers: ImageData[] = [];
      const halos: { x: number; y: number; radius: number }[] = [];
      const drawStar = vi.fn();
      const ctx = {
        fillStyle: "" as unknown,
        globalAlpha: 1,
        createLinearGradient: () => ({ addColorStop: () => {} }),
        createRadialGradient: (
          x: number,
          y: number,
          _r0: number,
          _x1: number,
          _y1: number,
          radius: number,
        ) => {
          halos.push({ x, y, radius });
          return { addColorStop: () => {} };
        },
        fillRect() {},
        beginPath() {},
        arc: drawStar,
        fill() {},
        createImageData: (width: number, height: number) => ({
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4),
        }),
        putImageData: (data: ImageData) => layers.push(data),
        drawImage() {},
      };
      const canvas = { width: 0, height: 0, getContext: () => ctx };
      vi.stubGlobal("document", { createElement: () => canvas });
      const { skyTexture } = await import("./sky");
      const texture = skyTexture(time, overcast);
      expect(texture).not.toBeNull();
      expect(skyTexture(time, overcast)).toBe(texture);
      if (overcast) {
        expect(halos).toEqual([]);
      } else {
        const primary = halos.find(({ x }) => x >= 0 && x < 1024)!;
        expect(primary).toBeDefined();
        // Invert the mirrored dome's UV mapping to recover the visible world ray.
        const azimuth = (primary.x / 1024) * Math.PI * 2;
        const inclination = (primary.y / 512) * Math.PI;
        const [x, y, z] = matchLighting(time, "seco", false).keyPosition;
        const length = Math.hypot(x, y, z);
        expect(Math.cos(azimuth) * Math.sin(inclination)).toBeCloseTo(x / length, 10);
        expect(Math.cos(inclination)).toBeCloseTo(y / length, 10);
        expect(Math.sin(azimuth) * Math.sin(inclination)).toBeCloseTo(z / length, 10);
        expect(primary.y).toBeLessThan(256);
        const expectedX = [
          primary.x,
          ...(primary.x < primary.radius ? [primary.x + 1024] : []),
          ...(primary.x + primary.radius > 1024 ? [primary.x - 1024] : []),
        ];
        expect(halos.map(({ x }) => x)).toEqual(expectedX);
        expect(halos.every(({ y, radius }) => y === primary.y && radius === primary.radius)).toBe(
          true,
        );
      }
      expect(drawStar).toHaveBeenCalledTimes(starCount);

      expect(layers).toHaveLength(1);
      const { data, width, height } = layers[0]!;
      for (let y = 0; y < height; y++) {
        const start = y * width * 4;
        expect(data.slice(start, start + 4)).toEqual(
          data.slice(start + (width - 2) * 4, start + (width - 1) * 4),
        );
        expect(data.slice(start + 4, start + 8)).toEqual(
          data.slice(start + (width - 1) * 4, start + width * 4),
        );
      }
    },
  );

  it("sharpens the clouds only when asked and never serves one bake for the other", async () => {
    const widths: number[] = [];
    const gradient = { addColorStop: () => {} };
    const ctx = {
      createLinearGradient: () => gradient,
      createRadialGradient: () => gradient,
      createImageData: (width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4),
      }),
      fillRect() {},
      putImageData() {},
      drawImage: (layer: { width: number }) => widths.push(layer.width),
    };
    vi.stubGlobal("document", {
      createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
    });
    const { skyTexture } = await import("./sky");
    const modest = skyTexture("dia");
    const fine = skyTexture("dia", false, true);
    expect(fine).not.toBe(modest);
    expect(skyTexture("dia", false, true)).toBe(fine);
    expect(skyTexture("dia")).toBe(modest);
    // Two columns repeat the edges of the cylinder.
    expect(widths).toEqual([256 + 2, 768 + 2]);
  });

  it.each([
    [
      false,
      0.25,
      [252, 249, 239],
      [143, 164, 186],
      "a730d84106e6142fc6c806a6987b16c3a76afefc8693cd67e23860f396259694",
    ],
    [
      true,
      0.25,
      [252, 249, 239],
      [143, 164, 186],
      "b86272c564dd459245a65d9685b1f5ba4646f68f6d83acd880ca013f5e938bfc",
    ],
    [
      true,
      -0.37,
      [105, 122, 143],
      [17, 26, 42],
      "7200c803acd97261b2fd6a8dcaf3a0e05cad0642cd7589468429b9e23f765dca",
    ],
  ] as const)(
    "keeps the 384×100 cloud overlay byte-identical",
    (overcast, bearing, light, shadow, sha) => {
      // Baseline digests protect appearance, wrap, shadows and alpha together.
      const layer = shadeClouds(384, 100, overcast, bearing, light, shadow);
      expect(createHash("sha256").update(layer).digest("hex")).toBe(sha);
    },
  );

  it("is periodic and storm banks cover more sky than fair-weather clouds", () => {
    for (const v of [0.13, 0.24, 0.35, 0.52, 0.67, 0.8]) {
      expect(cloudDensity(0, v, false)).toBeCloseTo(cloudDensity(1, v, false), 12);
      expect(cloudDensity(0.14, v, true)).toBeCloseTo(cloudDensity(1.14, v, true), 12);
    }
    const clear = shadeClouds(96, 36, false, 0.25, [247, 236, 210], [110, 117, 132]);
    const storm = shadeClouds(96, 36, true, 0.25, [247, 236, 210], [110, 117, 132]);
    const coverage = (a: Uint8ClampedArray) =>
      a.filter((value, i) => i % 4 === 3 && value > 96).length;
    expect(coverage(clear)).toBeGreaterThan(150);
    expect(coverage(storm)).toBeGreaterThan(coverage(clear) * 1.4);
    expect(shadeClouds(96, 36, false, 0.75, [247, 236, 210], [110, 117, 132])).not.toEqual(clear);
  });
});
