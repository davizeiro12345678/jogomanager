/** Analytic planning for the compatibility integrator's exponential turf drag.
 * This is a target estimate, not authority: collision, interception and actual
 * discrete integration remain in MatchSim. Rapier uses a different contact model. */
export function planGroundPass(distance: number, drag: number, arrivalSpeed: number) {
  if (
    ![distance, drag, arrivalSpeed].every(Number.isFinite) ||
    distance < 0 ||
    drag < 0 ||
    arrivalSpeed <= 0 ||
    arrivalSpeed > 29
  )
    return { power: 0, flight: 0, reachable: false };
  const required = arrivalSpeed + distance * drag;
  const power = Math.min(29, required);
  const reachable = required <= 29;
  const flight =
    drag < 1e-8 ? distance / power : Math.log1p((power - arrivalSpeed) / arrivalSpeed) / drag;
  return { power, flight, reachable };
}
