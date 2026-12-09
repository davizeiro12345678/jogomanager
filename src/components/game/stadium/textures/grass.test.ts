import { afterEach, expect, it, vi } from "vitest";
import { grassAlbedo } from "./grass";

afterEach(() => vi.unstubAllGlobals());

it("softens the perpendicular checker pass while retaining the main mowing bands", () => {
  // Record the real Canvas2D bake without relying on an emulated image rasterizer.
  const gradients: Array<{
    start: number[];
    stops: [number, string][];
  }> = [];
  const gradient = (...start: number[]) => {
    const stops: [number, string][] = [];
    gradients.push({ start, stops });
    return { addColorStop: (at: number, color: string) => stops.push([at, color]) };
  };
  const noop = () => {};
  const width = 1024;
  const context = {
    createLinearGradient: gradient,
    createRadialGradient: () => ({ addColorStop: noop }),
    getImageData: () => ({ data: new Uint8ClampedArray(width * width * 4) }),
    fillRect: vi.fn(),
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    beginPath: noop,
    arc: noop,
    fill: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
    putImageData: noop,
  };
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => context }) });
  const map = grassAlbedo("checker");
  expect(map?.image).toHaveProperty("width", width);
  expect(map?.generateMipmaps).toBe(true);

  // The first gradient is the overall base tint, followed by 40 primary bands.
  expect(gradients.slice(1, 41)).toHaveLength(40);
  expect(gradients[1]?.stops[1]?.[1]).toBe("rgba(226,255,214,0.075)");
  const perpendicular = gradients.slice(41);
  expect(perpendicular).toHaveLength(20);
  for (const strip of perpendicular) {
    expect(strip.stops.map(([at]) => at)).toEqual([0, 0.14, 0.86, 1]);
    expect(strip.stops[0]?.[1]).toMatch(/,0\)$/);
    expect(strip.stops[3]?.[1]).toMatch(/,0\)$/);
    const opacity = Number(strip.stops[1]?.[1].split(",").at(-1)?.slice(0, -1));
    expect(opacity).toBeGreaterThan(0.02);
    expect(opacity).toBeLessThan(0.04);
  }
  // Base-albedo mowing used to add over 20,000 stamps with 8px-periodic edges.
  expect(context.fillRect.mock.calls.length).toBeLessThan(300);
});
