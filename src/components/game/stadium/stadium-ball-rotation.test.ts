import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rotatePresentationBall } from "./stadium-ball";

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
