import { describe, expect, it } from "vitest";
import { bowlAttendance } from "./bowl-attendance";
import { BowlNearSeats } from "./bowl-near-seats";
import { bowlSupporterGeometry, CHAIR_REGION } from "./bowl-supporter-geometry";
import { bowlHeightAt, bowlLayout, bowlSeats } from "./stadium-bowl-layout";

const seats = bowlSeats(bowlLayout(11));
const attendance = (share: number) => bowlAttendance(seats, "#c8102e", "#0a6b3d", share);

describe("seated crowd", () => {
  it("keeps the far person light and the close one detailed", () => {
    const far = bowlSupporterGeometry("far");
    const near = bowlSupporterGeometry("near");
    // 16k seats use the far model: each extra triangle costs 16k.
    expect(far.index!.count / 3).toBeLessThanOrEqual(100);
    expect(near.index!.count / 3).toBeGreaterThan(400);
    for (const model of [far, near]) {
      const region = model.getAttribute("crowdRegion").array;
      const vertices = model.getAttribute("position").count;
      for (const name of ["normal", "color", "crowdLimb"])
        expect(model.getAttribute(name).count).toBe(vertices);
      expect(new Set(region).has(CHAIR_REGION)).toBe(true);
      const essential = model.userData["essentialIndices"] as number;
      expect(essential % 3).toBe(0);
      expect(essential).toBeLessThan(model.index!.count);
      // Pressure drops limbs only: chair, shirt and head come first.
      const limbs = model.getAttribute("crowdLimb");
      for (let i = 0; i < essential; i++) expect(limbs.getY(model.index!.getX(i))).toBe(0);
    }
  });

  it("seats every chair once, in culled blocks, the same way every time", () => {
    const blocks = attendance(0.9);
    expect(blocks.reduce((total, block) => total + block.count, 0)).toBe(seats.count);
    expect(blocks.length).toBeLessThanOrEqual(10);
    let taken = 0;
    for (const block of blocks) {
      for (let seat = 0; seat < block.count; seat++) {
        if (block.skins[seat * 3]! >= 0) taken++;
        const m = block.matrices;
        const gap = Math.hypot(
          m[seat * 16 + 12]! - block.sphere.center.x,
          m[seat * 16 + 13]! - block.sphere.center.y,
          m[seat * 16 + 14]! - block.sphere.center.z,
        );
        if (gap > block.sphere.radius) throw new Error("a seat leaves its culling sphere");
      }
    }
    expect(taken / seats.count).toBeGreaterThan(0.87);
    expect(taken / seats.count).toBeLessThan(0.93);
    expect(attendance(0.9).map((block) => block.shirts)).toEqual(
      blocks.map((block) => block.shirts),
    );
    expect(attendance(0).every((block) => block.skins.every((v, i) => i % 3 > 0 || v < 0))).toBe(
      true,
    );
  });

  it("gives the close mesh exactly the seats inside its radius", () => {
    const blocks = attendance(1);
    const picker = new BowlNearSeats(640).select(blocks, 0, 3, 34, 46);
    expect(picker.count).toBeGreaterThan(300);
    expect(picker.count).toBeLessThanOrEqual(640);
    const inside = blocks.reduce((total, { matrices: m, count }) => {
      for (let seat = 0; seat < count; seat++) {
        const o = seat * 16 + 12;
        if (Math.hypot(m[o]!, m[o + 1]! - 3, m[o + 2]! - 34) < picker.radius) total++;
      }
      return total;
    }, 0);
    expect(picker.count).toBe(inside);
    expect(picker.select(blocks, 0, 3, 34, 0)).toMatchObject({ count: 0, radius: 0 });
    expect(picker.select(blocks, NaN, 3, 34, 46)).toMatchObject({ count: 0, radius: 0 });
    expect(picker.select(blocks, 0, 400, 0, 46).count).toBe(0);
  });

  it("puts flags above the balcony, not inside it", () => {
    expect(bowlHeightAt(11, 0)).toBe(2);
    expect(bowlHeightAt(11, 9)).toBeGreaterThan(bowlHeightAt(11, 6) + 2);
  });
});
