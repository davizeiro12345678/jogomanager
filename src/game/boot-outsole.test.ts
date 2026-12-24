import { expect, it } from "vitest";
import { FOOTBALL_BOOT_PROFILE } from "./boot-profile";
import { footballBootStuds, footballBootTongue, footballBootUpperY } from "./rig-geometry";
import { lookFor, proportionsFor } from "./player-model";

it("nests studs into the outsole, mirrors the forefoot layout and caps turf penetration", () => {
  for (const id of ["small-player", "tall-player", "medium-player"]) {
    const { footH, footLen } = proportionsFor(lookFor(id, "DF"));
    const left = footballBootStuds(footLen, footH, -1);
    const right = footballBootStuds(footLen, footH, 1);
    expect(right.length).toBe(5);
    for (let i = 0; i < right.length; i++) {
      const r = right[i]!;
      const l = left[i]!;
      expect(r.x).toBeCloseTo(-l.x, 10);
      expect(r.z).toBe(l.z);
      expect(r.z / footLen).toBeGreaterThan(FOOTBALL_BOOT_PROFILE[0].z);
      expect(r.y + r.height / 2).toBeGreaterThan(-footH * 0.685);
      expect(r.y - r.height / 2).toBeGreaterThanOrEqual(-footH * 0.685 - 0.0061);
    }
    expect(right[0]!.z).not.toBe(right[1]!.z);
  }
});

it("follows the instep with a flush tongue instead of a rounded detached pad", () => {
  const p = proportionsFor(lookFor("boot-tongue", "MF"));
  const tongue = footballBootTongue(p.footLen, p.footH, 1);
  const xyz = tongue.getAttribute("position");
  let lift = 0;
  for (let i = 0; i < xyz.count; i++) {
    const surface = footballBootUpperY(p.footLen, p.footH, xyz.getX(i), xyz.getZ(i), 1);
    const delta = xyz.getY(i) - surface;
    expect(delta).toBeLessThan(p.footH * 0.06);
    lift = Math.max(lift, delta);
  }
  expect(lift).toBeGreaterThan(p.footH * 0.02);
  expect(tongue.index?.count).toBeLessThan(86);
  tongue.dispose();
});
