import { afterEach, expect, it, vi } from "vitest";
import * as THREE from "three";

import { STADIUM_SEATS_PER_TILE } from "@/game/stadium-seat-palette";
import { seatsTexture } from "./concrete";

afterEach(() => vi.unstubAllGlobals());

it("bakes rounded shells and separate curved seat pans into one unchanged row texture", () => {
  const noop = () => {};
  const ctx = {
    createLinearGradient: () => ({ addColorStop: noop }),
    fillRect: noop,
    beginPath: noop,
    closePath: noop,
    save: noop,
    restore: noop,
    moveTo: noop,
    lineTo: noop,
    clip: vi.fn(),
    fill: vi.fn(),
    quadraticCurveTo: vi.fn(),
  };
  vi.stubGlobal("document", {
    createElement: () => ({ getContext: () => ctx }),
  });
  const atlas = seatsTexture("#882211", "#142c67");
  expect(atlas?.image).toMatchObject({ width: 512, height: 128 });
  expect(atlas?.wrapS).toBe(THREE.RepeatWrapping);
  expect(atlas?.generateMipmaps).toBe(true);
  expect(ctx.clip).toHaveBeenCalledTimes(STADIUM_SEATS_PER_TILE);
  expect(ctx.fill).toHaveBeenCalledTimes(2 * STADIUM_SEATS_PER_TILE);
  expect(ctx.quadraticCurveTo).toHaveBeenCalledTimes(7 * STADIUM_SEATS_PER_TILE);
  expect(seatsTexture("#882211", "#142c67")).toBe(atlas);
});
