import type { CameraMode } from "@/game/camera-modes";

type RestartCutState = { restartSignal: number; restartHold: number };

/** An editorial handoff must not inherit a manually composed close-up. */
export function advanceDirectorEntryCut(
  state: { previousMode: CameraMode },
  mode: CameraMode,
  goalPulse: number,
) {
  const cut = state.previousMode !== "director" && mode === "director" && goalPulse <= 0.05;
  state.previousMode = mode;
  return cut;
}

/** A single editorial cut, then a brief composed shot. Manual control and
 * ongoing goal coverage take priority and consume the stale signal. */
export function advanceRestartCameraCut(
  state: RestartCutState,
  signal: number,
  mode: CameraMode,
  goalPulse: number,
  dt: number,
) {
  const automatic = mode === "broadcast" || mode === "director";
  const eligible = automatic && goalPulse <= 0.05;
  const cut = eligible && signal > state.restartSignal;
  state.restartSignal = signal;
  state.restartHold = !eligible ? 0 : cut ? 0.45 : Math.max(0, state.restartHold - dt);
  return cut;
}
