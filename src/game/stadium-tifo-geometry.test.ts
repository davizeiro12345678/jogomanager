import { expect, it } from "vitest";
import { FIELD_X, FIELD_Z } from "./sim-rules";
import { createStadiumTifoGeometry, stadiumTifoLayout } from "./stadium-tifo-geometry";

it("places the supporter-card mosaic against a raked stand instead of an opaque billboard", () => {
  const big = stadiumTifoLayout(14, FIELD_X, FIELD_Z);
  expect(big.width).toBeLessThan(FIELD_Z * 1.6);
  expect(big.width).toBeGreaterThan(30);
  expect(big.height).toBeLessThan((2 + 14 * 1.45) * 0.7);
  expect(big.height).toBeGreaterThan(7);
  expect(big.centerX).toBeGreaterThan(FIELD_X + 12);
  expect(big.centerY).toBeGreaterThan(6);
  const geometry = createStadiumTifoGeometry(big);
  try {
    const positions = geometry.getAttribute("position");
    expect(positions.count).toBeGreaterThan(4);
    let top = { y: -Infinity, z: 0 };
    let bottom = { y: Infinity, z: 0 };
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i),
        z = positions.getZ(i);
      if (y > top.y) top = { y, z };
      if (y < bottom.y) bottom = { y, z };
    }
    expect(top.z).toBeLessThan(bottom.z);
    expect(bottom.z - top.z).toBeCloseTo(big.height * (1.5 / 1.45), 5);
    // Held out over the steps: level with them, the people cut the letters.
    const rake = 1.5 / 1.45;
    const out = (top.z + top.y * rake) / Math.hypot(1, rake);
    expect(out).toBeGreaterThan(0.9);
    expect(out).toBeLessThan(1.6);
    expect(geometry.getAttribute("normal")).toBeDefined();
    expect(geometry.boundingSphere).not.toBeNull();
  } finally {
    geometry.dispose();
  }
  const small = stadiumTifoLayout(5, FIELD_X, FIELD_Z);
  expect(small.height).toBeLessThan(big.height);
  expect(small.centerY).toBeLessThan(big.centerY);
});
