import { beforeEach, describe, expect, it, vi } from "vitest";

type Puff = { x: number; y: number; w: number; h: number };

describe("deterministic seamless sky atlas", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllGlobals();
  });

  it("repeats exactly the same cloud geometry across the wrapped 1024px texture seam", async () => {
    const cloudGroups: Puff[][] = [];
    let current: Puff[] = [];
    let depth = 0;
    const ctx = {
      fillStyle: "" as unknown,
      globalAlpha: 1,
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
      fillRect(x: number, y: number, w: number, h: number) {
        if (depth === 2) current.push({ x, y, w, h });
      },
      beginPath: () => {},
      arc: () => {},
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
    expect(skyTexture("dia")).not.toBeNull();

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
    const mirrored = cloudGroups.filter((g, i) => {
      const next = cloudGroups[i + 1];
      return next && (sameTranslatedCloud(g, next, 1024) || sameTranslatedCloud(g, next, -1024));
    });
    expect(cloudGroups.length).toBeGreaterThan(26);
    expect(mirrored.length).toBeGreaterThan(0);
  });
});
