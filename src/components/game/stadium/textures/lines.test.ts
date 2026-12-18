import { afterEach, expect, it, vi } from "vitest";

import { LINES_H, LINES_W, pitchLinesTexture } from "./lines";

afterEach(() => vi.unstubAllGlobals());

it("weathers real markings without punching opaque holes or growing the atlas", () => {
  const noop = () => {};
  const context = {
    fillStyle: "",
    globalCompositeOperation: "",
    clearRect: noop,
    save: noop,
    restore: noop,
    beginPath: noop,
    rect: noop,
    moveTo: noop,
    lineTo: noop,
    stroke: noop,
    arc: noop,
    fill: noop,
    ellipse: vi.fn((x: number, y: number) => {
      expect(context.globalCompositeOperation).toBe("destination-out");
      expect(Number(context.fillStyle.slice(11, -1))).toBeLessThan(0.33);
      expect(x).toBeGreaterThan(0);
      expect(y).toBeGreaterThan(0);
    }),
  };
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => context }),
  });
  const map = pitchLinesTexture();
  const width = Math.round(LINES_W * 8);
  expect(map?.image).toMatchObject({ width, height: Math.round(LINES_H * 8) });
  const center = width / 2;
  const middleStamps = context.ellipse.mock.calls.filter(([x]) => Math.abs(x - center) <= 0.5);
  expect(middleStamps.length).toBeGreaterThan(35);
  expect(context.ellipse.mock.calls.length).toBeLessThan(650);
  expect(context.globalCompositeOperation).toBe("source-over");
});
