import { beforeEach, describe, expect, it, vi } from "vitest";

import { matchLighting } from "@/game/match-lighting";

type Puff = { x: number; y: number; w: number; h: number };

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
      const cloudGroups: Puff[][] = [];
      let current: Puff[] = [];
      let depth = 0;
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
          if (depth === 0) halos.push({ x, y, radius });
          return { addColorStop: () => {} };
        },
        fillRect(x: number, y: number, w: number, h: number) {
          if (depth === 2) current.push({ x, y, w, h });
        },
        beginPath: () => {},
        arc: drawStar,
        fill: () => {},
        save() {
          if (depth === 0) current = [];
          depth += 1;
        },
        restore() {
          depth -= 1;
          if (depth === 0) cloudGroups.push(current);
        },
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

      // A copied edge cloud must use identical puffs, radii, shadows and alpha;
      // otherwise rotating the panoramic sky exposes visibly different halves.
      const sameTranslatedCloud = (a: Puff[], b: Puff[], shift: number) =>
        a.length === b.length &&
        a.length > 0 &&
        a.every(
          (p, i) =>
            Math.abs(p.x + shift - b[i]!.x) < 0.0001 &&
            Math.abs(p.y - b[i]!.y) < 0.0001 &&
            Math.abs(p.w - b[i]!.w) < 0.0001 &&
            Math.abs(p.h - b[i]!.h) < 0.0001,
        );
      const wrapped = cloudGroups.flatMap((cloud) => {
        const left = Math.min(...cloud.map(({ x }) => x));
        const right = Math.max(...cloud.map(({ x, w }) => x + w));
        if (left < 0 && right > 0) return [{ cloud, shift: 1024 }];
        if (left < 1024 && right > 1024) return [{ cloud, shift: -1024 }];
        return [];
      });
      expect(wrapped.length).toBeGreaterThan(0);
      for (const { cloud, shift } of wrapped) {
        expect(cloudGroups.some((candidate) => sameTranslatedCloud(cloud, candidate, shift))).toBe(
          true,
        );
      }
    },
  );
});
