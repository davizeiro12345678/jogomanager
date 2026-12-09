import { describe, expect, it } from "vitest";
import {
  blockRestitution,
  bodyContactShare,
  fatigueStrikeFactor,
  firstTouchSpill,
  goalkeeperCanReach,
  headerPower,
  parryReboundSpeed,
  pitchTraction,
  quadraticDragDeceleration,
  settlesOnTurf,
  shotProfile,
  tackleDeflection,
  sweptBallPlayerContact,
} from "./match-physics-extras";

describe("match physics extras", () => {
  it("chip is softer and higher than a power shot", () => {
    expect(shotProfile("chip").power).toBeLessThan(shotProfile("shotPower").power);
    expect(shotProfile("chip").loft).toBeGreaterThan(1);
    expect(shotProfile("shotPlaced").spin).toBeGreaterThan(shotProfile("shot").spin);
  });
  it("keeps authored shot profiles immutable between deterministic match simulations", () => {
    const profile = shotProfile("shotPower");
    expect(Object.isFrozen(profile)).toBe(true);
    expect(() => Object.assign(profile, { power: 999 })).toThrow();
    expect(shotProfile("shotPower").power).toBeCloseTo(1.12);
  });

  it("sanitizes invalid tackle inputs before applying the release impulse", () => {
    expect(tackleDeflection(0, 0, NaN, 1, false)).toEqual({
      vx: 3.2,
      vz: 0,
      vy: 0.3,
      beforeTrap: 0.12,
    });
    const nonFinite = tackleDeflection(NaN, Infinity, -Infinity, NaN, true);
    expect(Object.values(nonFinite).every(Number.isFinite)).toBe(true);
    expect(tackleDeflection(0, 0, -30, -1, true).vx).toBeCloseTo(-5.2);
  });

  it("tired legs strike weaker", () => {
    expect(fatigueStrikeFactor(80)).toBe(1);
    expect(fatigueStrikeFactor(12)).toBeCloseTo(0.8796, 3);
  });
  it("stronger, heavier player yields less in contact", () => {
    expect(bodyContactShare(90, 92, 40, 66)).toBeLessThan(0.5);
    expect(bodyContactShare(50, 78, 50, 78)).toBeCloseTo(0.5);
  });
  it("wet pitch loses grip over the match", () => {
    expect(pitchTraction("clear", 5000)).toBe(1);
    expect(pitchTraction("rain", 0)).toBeCloseTo(0.72);
    expect(pitchTraction("rain", 5400)).toBeCloseTo(0.66);
  });
  it("drag grows with the square of speed", () => {
    expect(quadraticDragDeceleration(30) / quadraticDragDeceleration(15)).toBeCloseTo(4);
  });
  it("slow grounded ball settles, airborne does not", () => {
    expect(settlesOnTurf(0.2, 0.12)).toBe(true);
    expect(settlesOnTurf(0.2, 1)).toBe(false);
  });
  it("slide and heavy defender deaden blocks", () => {
    expect(blockRestitution(true, 90)).toBeLessThan(blockRestitution(false, 70));
  });
  it("hard shot parries further; strong keeper parries less", () => {
    expect(parryReboundSpeed(8, 36, 50)).toBeGreaterThan(parryReboundSpeed(8, 18, 50));
    expect(parryReboundSpeed(8, 30, 90)).toBeLessThan(parryReboundSpeed(8, 30, 40));
  });
  it("header uses cross pace and jump", () => {
    expect(headerPower(15, 20, 80)).toBeGreaterThan(headerPower(15, 5, 40));
  });
  it("revised goalkeepers only save physically reachable trajectories", () => {
    expect(goalkeeperCanReach(49, 0, 50, 0.5, 1, 85, 90)).toBe(true);
    expect(goalkeeperCanReach(30, 0, 50, 0.5, 1, 85, 90)).toBe(false);
    expect(goalkeeperCanReach(49, -4, 50, 3, 1, 85, 90)).toBe(false);
    expect(goalkeeperCanReach(49, 0, 50, 0, Number.NaN, 85, 90)).toBe(false);
  });

  it("prevents fast ball tunneling past a standing defender", () => {
    const hit = sweptBallPlayerContact(-10, 0, 10, 0, 0, 0.5, 1.25);
    expect(hit).not.toBeNull();
    expect(hit?.fraction).toBeCloseTo(0.5);
    expect(hit?.distance).toBeCloseTo(0.5);
    expect(sweptBallPlayerContact(-10, 0, 10, 0, 0, 3, 1.25)).toBeNull();
  });

  it("rejects impossible contact inputs and retains stationary-ball contact", () => {
    expect(sweptBallPlayerContact(0, 0, 0, 0, 0.5, 0, 1.25)).toEqual({
      fraction: 1,
      distance: 0.5,
    });
    expect(sweptBallPlayerContact(0, 0, 0, 0, 2, 0, 1.25)).toBeNull();
    expect(sweptBallPlayerContact(0, 0, 10, 0, 1, 0, -1)).toBeNull();
    expect(sweptBallPlayerContact(0, 0, Number.NaN, 0, 1, 0, 1)).toBeNull();
    expect(sweptBallPlayerContact(0, 0, Number.MAX_VALUE, 1, 1, 0, 1)).toBeNull();
  });

  it("keeps swept contact and radius boundaries across 100 mirrored cases", () => {
    const radius = 1.25;
    for (const direction of [-1, 1]) {
      for (const speed of [8, 15, 30, 42, 60]) {
        for (const step of [1 / 60, 1 / 30]) {
          const halfDistance = (direction * speed * step) / 2;
          for (const offset of [-radius, 0, 0.4, radius, radius + 0.001]) {
            const hit = sweptBallPlayerContact(
              -halfDistance,
              0,
              halfDistance,
              0,
              0,
              offset,
              radius,
            );
            expect(hit).toEqual(
              Math.abs(offset) <= radius ? { fraction: 0.5, distance: Math.abs(offset) } : null,
            );
          }
        }
      }
    }
  });

  it("hard or wet ball spills further", () => {
    expect(firstTouchSpill(4, 30, "rain")).toBeGreaterThan(firstTouchSpill(4, 10, "clear"));
  });
});
