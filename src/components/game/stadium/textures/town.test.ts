import { afterEach, expect, it, vi } from "vitest";
import { paintTown } from "./town";

type Rect = [number, number, number, number, string];

function record(time: "dia" | "noite", club: string) {
  const rects: Rect[] = [];
  const context = {
    fillStyle: "",
    beginPath() {},
    ellipse() {},
    scale() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    fill() {},
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push([x, y, w, h, this.fillStyle]);
    },
  };
  vi.stubGlobal("document", {
    createElement: () => ({ width: 0, height: 0, getContext: () => context }),
  });
  paintTown(time, club)?.dispose();
  return rects;
}

afterEach(() => vi.unstubAllGlobals());

it("builds the same town for a club at any hour, and another one for its rival", () => {
  const blocks = (rects: Rect[]) =>
    rects.filter(([, , w, h]) => w > 10 && w < 2048 && h > 20).map(([x, y, w, h]) => [x, y, w, h]);
  const home = blocks(record("dia", "vas"));
  expect(home.length).toBeGreaterThan(60);
  expect(blocks(record("dia", "vas"))).toEqual(home);
  expect(blocks(record("dia", "ars"))).not.toEqual(home);
  expect(blocks(record("noite", "vas"))).toEqual(home);
});

it("keeps every block on the ground and closes the whole street", () => {
  const rects = record("noite", "vas");
  for (const [, y, w, h] of rects.filter(([, , w, h]) => w > 10 && h > 20)) {
    expect(y).toBeGreaterThanOrEqual(0);
    expect(y + h).toBeCloseTo(128, 6);
    expect(w).toBeGreaterThan(0);
  }
  expect(rects.at(-1)!.slice(0, 4)).toEqual([0, 126, 2048, 2]);
});
