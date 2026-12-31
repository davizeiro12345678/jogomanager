import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ballGroundImpact, ballWaterSpray, rotatePresentationBall } from "./stadium-ball";

describe("ball presentation rotation", () => {
  it("shows spin on an airborne ball travelling vertically", () => {
    const ball = new THREE.Object3D();
    rotatePresentationBall(
      ball,
      new THREE.Vector3(),
      { vx: 0, vz: 0, height: 2 },
      4,
      0.05,
      false,
      0,
      0,
    );
    expect(ball.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0.2, 8);
  });

  it("turns the drawn spin the same way the match bends the ball", () => {
    for (const spin of [5, -5]) {
      const ball = new THREE.Object3D();
      const state = { vx: 20, vz: 0, height: 2 };
      rotatePresentationBall(ball, new THREE.Vector3(), state, spin, 0.016, false, 0, 0, 0.1);
      // Remove the forward roll; what is left is the spin about Y.
      const roll = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 0, -1),
        Math.min(90, 20 / 0.12) * 0.016 * 0.35,
      );
      const twist = roll.clone().invert().premultiply(ball.quaternion.clone());
      const omega = new THREE.Vector3(twist.x, twist.y, twist.z).normalize();
      const magnus = omega.cross(new THREE.Vector3(state.vx, 0, state.vz));
      // The match accelerates the ball along (-vz, vx) * spin: +z here.
      expect(Math.sign(magnus.z)).toBe(Math.sign(spin));
    }
  });

  it("keeps a ball drawn in the same place still while the match is paused", () => {
    const ball = new THREE.Object3D();
    const axis = new THREE.Vector3();
    for (let frame = 0; frame < 60; frame++)
      rotatePresentationBall(ball, axis, { vx: 20, vz: 0, height: 2 }, 3, 1 / 60, false, 0, 0, 0);
    expect(ball.quaternion.angleTo(new THREE.Quaternion())).toBe(0);
    rotatePresentationBall(ball, axis, { vx: 0, vz: 0, height: 2 }, 3, 1 / 60, false, 0, 0, 0.05);
    expect(ball.quaternion.angleTo(new THREE.Quaternion())).toBeGreaterThan(0);
  });

  it("does not apply rotation during a reset or spin to a grounded stationary ball", () => {
    const ball = new THREE.Object3D();
    const axis = new THREE.Vector3();
    rotatePresentationBall(ball, axis, { vx: 4, vz: 0, height: 0.12 }, 4, 0.05, true, 3.9, 0);
    rotatePresentationBall(ball, axis, { vx: 10, vz: 0, height: 0.12 }, 4, 0.05, false, 0, 0);
    expect(ball.quaternion.angleTo(new THREE.Quaternion())).toBe(0);
  });

  it("rolls by rendered distance instead of snapshot velocity and ignores invalid spin", () => {
    const ball = new THREE.Object3D();
    const axis = new THREE.Vector3();
    rotatePresentationBall(ball, axis, { vx: 0, vz: 10, height: 0.12 }, 4, 0.01, false, 0.06, 0);
    expect(ball.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0.5, 8);
    expect(ball.quaternion.z).toBeCloseTo(-Math.sin(0.25), 8);
    const before = ball.quaternion.clone();
    rotatePresentationBall(ball, axis, { vx: 0, vz: 0, height: 2 }, NaN, 0.05, false, 0, 0);
    expect(ball.quaternion.equals(before)).toBe(true);
  });
});

it("scales the water splash with the impact and accepts a low bounce across nearby frames", () => {
  const impact = ballGroundImpact(-4, 1.8, 0.19);
  expect(impact).toBe(4);
  expect(ballWaterSpray(impact, 0.88)).toBeGreaterThan(ballWaterSpray(2, 0.88));
  expect(ballWaterSpray(impact, 0.88)).toBeGreaterThan(ballWaterSpray(impact, 0.6));
  expect(ballWaterSpray(impact, 0.2)).toBe(0);
  expect(ballWaterSpray(0.8, 1)).toBe(0);
  expect(ballGroundImpact(-4, -0.2, 0.15)).toBe(0);
  expect(ballGroundImpact(-4, 1.8, 0.8)).toBe(0);
});
