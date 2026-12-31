/**
 * Lightweight, framework-agnostic store for transient 3D camera interaction
 * (orbit, tilt, zoom, pitch peek, and player focus lock).
 *
 * Kept intentionally free of React, Three.js, and VisualSettings persistence so
 * user camera gestures never trigger `useResolvedVisual` or `FpsMeter` remounts,
 * and untouched frames preserve 100% deterministic benchmark framing.
 */

export interface CameraInteractionState {
  orbitYaw: number;
  orbitPitch: number;
  zoomScale: number;
  panX: number;
  panZ: number;
  peekX: number | null;
  peekZ: number | null;
  peekUntil: number;
  focusPlayerId: string | null;
  focusUntil: number;
  revision: number;
}

export const CAMERA_ORBIT_YAW_LIMIT = 1.25;
export const CAMERA_ORBIT_PITCH_MIN = -0.42;
export const CAMERA_ORBIT_PITCH_MAX = 0.52;
export const CAMERA_ZOOM_MIN = 0.55;
export const CAMERA_ZOOM_MAX = 1.6;
export const CAMERA_PAN_X_LIMIT = 46;
export const CAMERA_PAN_Z_LIMIT = 31;

const BASE_STATE: Omit<CameraInteractionState, "revision"> = {
  orbitYaw: 0,
  orbitPitch: 0,
  zoomScale: 1,
  panX: 0,
  panZ: 0,
  peekX: null,
  peekZ: null,
  peekUntil: 0,
  focusPlayerId: null,
  focusUntil: 0,
};

let currentState: CameraInteractionState = Object.freeze({
  ...BASE_STATE,
  revision: 0,
});

const listeners = new Set<() => void>();

function clamp(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function snapZero(value: number, epsilon = 1e-5): number {
  return Math.abs(value) < epsilon ? 0 : value;
}

function emit(next: Omit<CameraInteractionState, "revision">): CameraInteractionState {
  const same =
    next.orbitYaw === currentState.orbitYaw &&
    next.orbitPitch === currentState.orbitPitch &&
    next.zoomScale === currentState.zoomScale &&
    next.panX === currentState.panX &&
    next.panZ === currentState.panZ &&
    next.peekX === currentState.peekX &&
    next.peekZ === currentState.peekZ &&
    next.peekUntil === currentState.peekUntil &&
    next.focusPlayerId === currentState.focusPlayerId &&
    next.focusUntil === currentState.focusUntil;
  if (same) return currentState;

  currentState = Object.freeze({
    ...next,
    revision: currentState.revision + 1,
  });
  for (const listener of listeners) listener();
  return currentState;
}

export function getCameraInteraction(): CameraInteractionState {
  return currentState;
}

export function subscribeCameraInteraction(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function hasActivePitchPeek(state: CameraInteractionState, now = Date.now()): boolean {
  return (
    state.peekX !== null &&
    state.peekZ !== null &&
    Number.isFinite(state.peekX) &&
    Number.isFinite(state.peekZ) &&
    (state.peekUntil === Number.POSITIVE_INFINITY || now <= state.peekUntil)
  );
}

export function hasActivePlayerFocus(state: CameraInteractionState, now = Date.now()): boolean {
  return (
    state.focusPlayerId !== null &&
    (state.focusUntil === Number.POSITIVE_INFINITY || now <= state.focusUntil)
  );
}

export function isCameraInteractionUntouched(
  state: CameraInteractionState,
  now = Date.now(),
): boolean {
  return (
    state.orbitYaw === 0 &&
    state.orbitPitch === 0 &&
    state.zoomScale === 1 &&
    state.panX === 0 &&
    state.panZ === 0 &&
    !hasActivePitchPeek(state, now) &&
    !hasActivePlayerFocus(state, now)
  );
}

/** Seconds the current shot is kept after the viewer last moved the camera. */
export const CAMERA_NUDGE_HOLD_SECONDS = 5;

/** A recent nudge keeps the shot so the picture does not cut under the viewer's
 * hand. Their zoom and orbit stay applied, but automatic shots then resume. */
export function cameraInteractionHoldsShot(
  state: CameraInteractionState,
  secondsSinceNudge: number,
  now = Date.now(),
): boolean {
  if (hasActivePitchPeek(state, now) || hasActivePlayerFocus(state, now)) return true;
  return secondsSinceNudge < CAMERA_NUDGE_HOLD_SECONDS && !isCameraInteractionUntouched(state, now);
}

export function nudgeCameraOrbit(deltaYaw: number, deltaPitch: number): CameraInteractionState {
  const dy = Number.isFinite(deltaYaw) ? deltaYaw : 0;
  const dp = Number.isFinite(deltaPitch) ? deltaPitch : 0;
  return emit({
    ...currentState,
    orbitYaw: snapZero(
      clamp(currentState.orbitYaw + dy, -CAMERA_ORBIT_YAW_LIMIT, CAMERA_ORBIT_YAW_LIMIT, 0),
    ),
    orbitPitch: snapZero(
      clamp(currentState.orbitPitch + dp, CAMERA_ORBIT_PITCH_MIN, CAMERA_ORBIT_PITCH_MAX, 0),
    ),
  });
}

export function nudgeCameraZoom(deltaScale: number): CameraInteractionState {
  const ds = Number.isFinite(deltaScale) ? deltaScale : 0;
  const next = clamp(currentState.zoomScale + ds, CAMERA_ZOOM_MIN, CAMERA_ZOOM_MAX, 1);
  return emit({
    ...currentState,
    zoomScale: Math.abs(next - 1) < 1e-4 ? 1 : next,
  });
}

export function setCameraZoom(zoomScale: number): CameraInteractionState {
  const next = clamp(zoomScale, CAMERA_ZOOM_MIN, CAMERA_ZOOM_MAX, 1);
  return emit({
    ...currentState,
    zoomScale: Math.abs(next - 1) < 1e-4 ? 1 : next,
  });
}

export function panCameraBy(deltaX: number, deltaZ: number): CameraInteractionState {
  const dx = Number.isFinite(deltaX) ? deltaX : 0;
  const dz = Number.isFinite(deltaZ) ? deltaZ : 0;
  return emit({
    ...currentState,
    panX: snapZero(clamp(currentState.panX + dx, -CAMERA_PAN_X_LIMIT, CAMERA_PAN_X_LIMIT, 0)),
    panZ: snapZero(clamp(currentState.panZ + dz, -CAMERA_PAN_Z_LIMIT, CAMERA_PAN_Z_LIMIT, 0)),
  });
}

export function peekPitchLocation(
  x: number,
  z: number,
  durationMs = 4000,
  now = Date.now(),
): CameraInteractionState {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return currentState;
  const safeDuration =
    durationMs === Number.POSITIVE_INFINITY
      ? Number.POSITIVE_INFINITY
      : Math.max(250, Number.isFinite(durationMs) ? durationMs : 4000);
  return emit({
    ...currentState,
    peekX: clamp(x, -CAMERA_PAN_X_LIMIT, CAMERA_PAN_X_LIMIT, 0),
    peekZ: clamp(z, -CAMERA_PAN_Z_LIMIT, CAMERA_PAN_Z_LIMIT, 0),
    peekUntil:
      safeDuration === Number.POSITIVE_INFINITY ? Number.POSITIVE_INFINITY : now + safeDuration,
    focusPlayerId: null,
    focusUntil: 0,
  });
}

export function clearPitchPeek(): CameraInteractionState {
  if (currentState.peekX === null && currentState.peekZ === null && currentState.peekUntil === 0) {
    return currentState;
  }
  return emit({
    ...currentState,
    peekX: null,
    peekZ: null,
    peekUntil: 0,
  });
}

export function focusCameraPlayer(
  playerId: string | null,
  durationMs?: number,
  now = Date.now(),
): CameraInteractionState {
  if (!playerId) {
    return emit({
      ...currentState,
      focusPlayerId: null,
      focusUntil: 0,
    });
  }
  const until =
    durationMs === undefined || durationMs === Number.POSITIVE_INFINITY
      ? Number.POSITIVE_INFINITY
      : now + Math.max(250, Number.isFinite(durationMs) ? durationMs : 4000);
  return emit({
    ...currentState,
    focusPlayerId: playerId,
    focusUntil: until,
    peekX: null,
    peekZ: null,
    peekUntil: 0,
  });
}

export function toggleCameraPlayerFocus(
  playerId: string,
  durationMs?: number,
  now = Date.now(),
): CameraInteractionState {
  if (currentState.focusPlayerId === playerId && hasActivePlayerFocus(currentState, now)) {
    return focusCameraPlayer(null);
  }
  return focusCameraPlayer(playerId, durationMs, now);
}

export function expireCameraInteraction(now = Date.now()): boolean {
  const peekExpired =
    currentState.peekX !== null &&
    currentState.peekUntil !== Number.POSITIVE_INFINITY &&
    now > currentState.peekUntil;
  const focusExpired =
    currentState.focusPlayerId !== null &&
    currentState.focusUntil !== Number.POSITIVE_INFINITY &&
    now > currentState.focusUntil;
  if (!peekExpired && !focusExpired) return false;
  emit({
    ...currentState,
    ...(peekExpired ? { peekX: null, peekZ: null, peekUntil: 0 } : {}),
    ...(focusExpired ? { focusPlayerId: null, focusUntil: 0 } : {}),
  });
  return true;
}

export function resetCameraInteraction(): CameraInteractionState {
  return emit(BASE_STATE);
}
