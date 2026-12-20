import { describe, expect, it } from "vitest";
import { broadcastFraming } from "@/game/stadium-visual-calibration";
import { FIELD_Z } from "@/game/sim-rules";
import {
  applyCameraInteraction,
  avoidBroadcastRoofOcclusion,
  framingFor,
} from "./StadiumCameraFraming";

describe("mobile broadcast shot roof clearance", () => {
  const original = broadcastFraming(0, 0, 0, 0);

  it("puts portrait TV lens in front of the near grandstand roof", () => {
    const framed = avoidBroadcastRoofOcclusion("wide", original, 390 / 844);
    // The nearest visible roof starts at FIELD_Z + 14.5 in low settings.
    expect(framed.pz).toBeLessThan(FIELD_Z + 14.5);
    expect(framed.pz).toBeCloseTo(FIELD_Z + 8, 5);
    expect(framed.py).toBeGreaterThan(25);
    expect(framed.lz).toBe(original.lz);
  });

  it("travels with the ball to the goal line so a phone keeps it near the centre", () => {
    const wide = broadcastFraming(48, 0, 0, 0);
    const framed = avoidBroadcastRoofOcclusion("wide", wide, 390 / 844);
    expect(48 - framed.lx).toBeLessThan(4);
    expect(framed.px).toBeCloseTo(framed.lx, 5);
    expect(framed.ly).toBeLessThan(wide.ly);
  });

  it("preserves desktop, manually chosen camera shots and source object", () => {
    expect(avoidBroadcastRoofOcclusion("wide", original, 1440 / 900)).toBe(original);
    expect(avoidBroadcastRoofOcclusion("skycam", original, 390 / 844)).toBe(original);
    expect(avoidBroadcastRoofOcclusion("wide", original, Number.NaN)).toBe(original);
    expect(original.pz).toBe(60);
  });

  it("interpolates without a visible jump around landscape breakpoints", () => {
    const near = avoidBroadcastRoofOcclusion("wide", original, 0.84);
    const start = avoidBroadcastRoofOcclusion("wide", original, 0.85);
    expect(start).toBe(original);
    expect(near.pz).toBeLessThan(original.pz);
    expect(near.pz).toBeGreaterThan(FIELD_Z + 8);
  });
});

it.each([-1, 1])("keeps the sideline lens at the field side of the dugout (%i)", (side) => {
  const bz = side * 12;
  const shot = framingFor(
    "sideline",
    {
      bx: 0,
      bz,
      speed: 0,
      height: 0,
      attackDir: 1,
      pulse: 0,
      nearGoal: 0,
      holder: null,
      heading: 0,
      focusX: null,
      focusZ: null,
    },
    0,
  );
  const dugoutFront = FIELD_Z + 6.5 - 3.4 / 2;
  expect(side * shot.pz).toBeGreaterThan(FIELD_Z);
  expect(side * shot.pz).toBeLessThan(dugoutFront);
  expect(shot.lz).toBe(bz);
});

it.each([-28, 0, 28])("keeps the low rail view pitch-side of the front row (ball z=%i)", (bz) => {
  const shot = framingFor(
    "lowline",
    {
      bx: 16,
      bz,
      speed: 0,
      height: 0,
      attackDir: 1,
      pulse: 0,
      nearGoal: 0,
      holder: null,
      heading: 0,
      focusX: null,
      focusZ: null,
    },
    0,
  );
  expect(shot.pz).toBeGreaterThan(FIELD_Z + 3.5); // separate from the sideline lens
  expect(shot.pz).toBeLessThan(FIELD_Z + 4.4); // pitch-side of photographers and stands
  expect(shot.py).toBe(3.2);
  expect(shot.fov).toBe(40);
  expect(shot.lz).toBe(bz);
});

describe("applyCameraInteraction", () => {
  const base = broadcastFraming(0, 0, 0, 0);

  it("returns the exact framing reference when interaction is untouched", () => {
    const out = applyCameraInteraction(base, {
      orbitYaw: 0,
      orbitPitch: 0,
      zoomScale: 1,
      panX: 0,
      panZ: 0,
      targetX: null,
      targetZ: null,
    });
    expect(out).toBe(base);
  });

  it("orbits, zooms, pans, and centers on a focus target while staying above the pitch", () => {
    const out = applyCameraInteraction(base, {
      orbitYaw: 0.4,
      orbitPitch: -0.35,
      zoomScale: 0.7,
      panX: 4,
      panZ: -2,
      targetX: 18,
      targetZ: -9,
    });
    expect(out).not.toBe(base);
    expect(out.lx).toBe(22);
    expect(out.lz).toBe(-11);
    expect(out.py).toBeGreaterThanOrEqual(2.1);
    const dist = Math.hypot(out.px - out.lx, out.py - out.ly, out.pz - out.lz);
    expect(dist).toBeLessThan(26);
  });
});
