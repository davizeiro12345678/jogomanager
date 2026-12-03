import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rotatePresentationBall } from "./stadium-ball";

describe("ball presentation rotation", () => {
  it("shows spin on an airborne ball travelling vertically", () => {
    const ball = new THREE.Object3D();
    rotatePresentationBall(ball, new THREE.Vector3(), { vx: 0, vz: 0, height: 2 }, 4, 0.05, false);
    expect(ball.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0.2, 8);
  });

  it("does not apply rotation during a reset or spin to a grounded stationary ball", () => {
    const ball = new THREE.Object3D();
    const axis = new THREE.Vector3();
    rotatePresentationBall(ball, axis, { vx: 4, vz: 0, height: 2 }, 4, 0.05, true);
    rotatePresentationBall(ball, axis, { vx: 0, vz: 0, height: 0.12 }, 4, 0.05, false);
    expect(ball.quaternion.angleTo(new THREE.Quaternion())).toBe(0);
  });

  it("keeps moving-ball rolling behavior and ignores invalid spin", () => {
    const ball = new THREE.Object3D();
    const axis = new THREE.Vector3();
    rotatePresentationBall(ball, axis, { vx: 1.2, vz: 0, height: 0.12 }, 4, 0.05, false);
    expect(ball.quaternion.angleTo(new THREE.Quaternion())).toBeCloseTo(0.5, 8);
    const before = ball.quaternion.clone();
    rotatePresentationBall(ball, axis, { vx: 0, vz: 0, height: 2 }, NaN, 0.05, false);
    expect(ball.quaternion.equals(before)).toBe(true);
  });
});
