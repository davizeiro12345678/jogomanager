import { expect, it } from "vitest";
import * as THREE from "three";

import { bannerInk } from "./tifo";

const light = (hex: string) => {
  const c = new THREE.Color(hex);
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
};

it("keeps the club letters when they can be read on the cloth", () => {
  expect(bannerInk("#101418", "#f5f5f2")).toBe("#f5f5f2");
  expect(bannerInk("#ffffff", "#0b2a6b")).toBe("#0b2a6b");
  // Black on a mid blue is legal contrast and still unreadable under a roof.
  expect(bannerInk("#0d8bd9", "#101418")).toBe("#ffffff");
});

it("never leaves letters that fade into the cloth", () => {
  const colors = ["#c8102e", "#0a6b3c", "#0b2a6b", "#f5c400", "#ffffff", "#101418", "#7a7a7a"];
  expect(bannerInk("#0a6b3c", "#c8102e")).toBe("#ffffff");
  for (const cloth of colors)
    for (const letters of colors) {
      const [a, b] = [light(cloth), light(bannerInk(cloth, letters))];
      expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4);
    }
});
