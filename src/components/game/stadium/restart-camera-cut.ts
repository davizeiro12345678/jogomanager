import type { CameraMode } from "@/game/camera-modes";

type RestartCutState = { restartSignal: number; restartHold: number };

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
