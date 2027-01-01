import { expect, it, vi } from "vitest";
import { mosaicTexture } from "./tifo";

it("leaves real gaps between individual tifo cards instead of an opaque wall", () => {
  const fills: number[][] = [];
  const clears: number[][] = [];
  const ctx = {
    fillStyle: "",
    globalAlpha: 1,
    fillRect: (x: number, y: number, width: number, height: number) =>
      fills.push([x, y, width, height]),
    clearRect: (x: number, y: number, width: number, height: number) =>
      clears.push([x, y, width, height]),
    scale: () => undefined,
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    rotate: () => undefined,
    fillText: () => undefined,
    getImageData: (_x: number, _y: number, width: number, height: number) => ({
      data: new Uint8ClampedArray(width * height * 4),
    }),
  };
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => ctx }),
  });
  try {
    const tex = mosaicTexture("AZU", "#f1a808", "#152a57");
    expect(tex).not.toBeNull();
    expect(clears).toContainEqual([0, 0, 256, 128]);
    expect(fills.some(([, , width, height]) => width === 256 && height === 128)).toBe(false);
    // Paper and shade of a card share its size. Nearly everybody of the 86 by 19
    // holds one up, or the letters fall apart, and still not everybody does.
    const cards = fills.filter(([, , , height]) => height === 5.6).length / 2;
    expect(cards).toBeGreaterThan(86 * 19 * 0.9);
    expect(cards).toBeLessThan(86 * 19 * 0.99);
    expect(tex!.image).toMatchObject({ width: 512, height: 256 });
    expect(fills.every(([, , width, height]) => width! < 7 && height! < 14)).toBe(true);
    tex?.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});
