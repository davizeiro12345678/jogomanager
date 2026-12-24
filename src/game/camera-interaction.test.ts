import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CAMERA_NUDGE_HOLD_SECONDS,
  CAMERA_ORBIT_PITCH_MAX,
  CAMERA_ORBIT_PITCH_MIN,
  CAMERA_ORBIT_YAW_LIMIT,
  CAMERA_PAN_X_LIMIT,
  CAMERA_PAN_Z_LIMIT,
  CAMERA_ZOOM_MAX,
  CAMERA_ZOOM_MIN,
  cameraInteractionHoldsShot,
  clearPitchPeek,
  expireCameraInteraction,
  focusCameraPlayer,
  getCameraInteraction,
  hasActivePitchPeek,
  hasActivePlayerFocus,
  isCameraInteractionUntouched,
  nudgeCameraOrbit,
  nudgeCameraZoom,
  panCameraBy,
  peekPitchLocation,
  resetCameraInteraction,
  setCameraZoom,
  subscribeCameraInteraction,
  toggleCameraPlayerFocus,
} from "./camera-interaction";

describe("camera-interaction external store", () => {
  beforeEach(() => {
    resetCameraInteraction();
  });

  it("starts untouched and idempotently resets without redundant notifications", () => {
    const state = getCameraInteraction();
    expect(isCameraInteractionUntouched(state)).toBe(true);
    expect(state.orbitYaw).toBe(0);
    expect(state.orbitPitch).toBe(0);
    expect(state.zoomScale).toBe(1);
    expect(state.panX).toBe(0);
    expect(state.panZ).toBe(0);
    expect(state.focusPlayerId).toBeNull();

    const listener = vi.fn();
    const unsub = subscribeCameraInteraction(listener);
    resetCameraInteraction();
    expect(listener).not.toHaveBeenCalled();

    nudgeCameraOrbit(0.25, -0.1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(isCameraInteractionUntouched(getCameraInteraction())).toBe(false);

    resetCameraInteraction();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(isCameraInteractionUntouched(getCameraInteraction())).toBe(true);
    unsub();
  });

  it("holds the shot for a few seconds after a nudge, and for as long as a focus lasts", () => {
    expect(cameraInteractionHoldsShot(getCameraInteraction(), 0)).toBe(false);
    const zoomed = nudgeCameraZoom(-0.1);
    expect(cameraInteractionHoldsShot(zoomed, 0.5)).toBe(true);
    expect(cameraInteractionHoldsShot(zoomed, CAMERA_NUDGE_HOLD_SECONDS)).toBe(false);
    const focused = focusCameraPlayer("home-9");
    expect(cameraInteractionHoldsShot(focused, 60)).toBe(true);
  });

  it("clamps orbit, zoom, and pan bounds and ignores non-finite inputs", () => {
    nudgeCameraOrbit(99, -99);
    expect(getCameraInteraction().orbitYaw).toBe(CAMERA_ORBIT_YAW_LIMIT);
    expect(getCameraInteraction().orbitPitch).toBe(CAMERA_ORBIT_PITCH_MIN);

    nudgeCameraOrbit(0, 99);
    expect(getCameraInteraction().orbitPitch).toBe(CAMERA_ORBIT_PITCH_MAX);

    nudgeCameraOrbit(Number.NaN, Number.POSITIVE_INFINITY);
    expect(getCameraInteraction().orbitYaw).toBe(CAMERA_ORBIT_YAW_LIMIT);

    setCameraZoom(0.1);
    expect(getCameraInteraction().zoomScale).toBe(CAMERA_ZOOM_MIN);
    nudgeCameraZoom(10);
    expect(getCameraInteraction().zoomScale).toBe(CAMERA_ZOOM_MAX);
    setCameraZoom(Number.NaN);
    expect(getCameraInteraction().zoomScale).toBe(1);

    panCameraBy(500, -500);
    expect(getCameraInteraction().panX).toBe(CAMERA_PAN_X_LIMIT);
    expect(getCameraInteraction().panZ).toBe(-CAMERA_PAN_Z_LIMIT);
  });

  it("supports timed pitch peek and player focus lock/toggle with expiry", () => {
    peekPitchLocation(24, -12, 2000, 1000);
    expect(hasActivePitchPeek(getCameraInteraction(), 2500)).toBe(true);
    expect(getCameraInteraction().peekX).toBe(24);
    expect(getCameraInteraction().peekZ).toBe(-12);

    expect(expireCameraInteraction(2500)).toBe(false);
    expect(expireCameraInteraction(3500)).toBe(true);
    expect(hasActivePitchPeek(getCameraInteraction(), 3500)).toBe(false);
    expect(getCameraInteraction().peekX).toBeNull();

    focusCameraPlayer("home-10", undefined, 4000);
    expect(hasActivePlayerFocus(getCameraInteraction(), 999999)).toBe(true);
    expect(getCameraInteraction().focusPlayerId).toBe("home-10");

    toggleCameraPlayerFocus("home-10", undefined, 4100);
    expect(getCameraInteraction().focusPlayerId).toBeNull();

    peekPitchLocation(10, 5, 1000, 5000);
    clearPitchPeek();
    expect(getCameraInteraction().peekX).toBeNull();
  });
});
