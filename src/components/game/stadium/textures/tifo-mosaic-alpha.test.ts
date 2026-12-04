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
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    rotate: () => undefined,
  };
  const canvas = { width: 0, height: 0, getContext: () => ctx };
  vi.stubGlobal("document", { createElement: () => canvas });
  try {
    const tex = mosaicTexture("#f1a808", "#152a57");
    expect(tex).not.toBeNull();
    expect(clears).toContainEqual([0, 0, 512, 256]);
    expect(fills.some(([, , width, height]) => width === 512 && height === 256)).toBe(false);
    expect(fills.length).toBeGreaterThan(1000);
    expect(fills.every(([, , width, height]) => width! < 7 && height! < 14)).toBe(true);
    tex?.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});
