/**
 * What one athlete is showing, measured in seconds of presentation.
 *
 * Match time cannot do this job: live it runs six times faster than the
 * spectator's second, moves in 100 ms steps and stands still at half time and
 * in shootouts. A 3.6 s gesture timed with it played in a blur or was cut off.
 * The state belongs to the athlete, not to a renderer, so the detailed and the
 * instanced body agree when the camera swaps one for the other.
 */
interface Moment {
  clip: string | null;
  since: number;
  action: string | null;
  actionT: number;
  seed: number;
}

const owners = new WeakMap<object, Map<string, Moment>>();
const clocks = new WeakMap<object, { now: number; seen: number }>();

/**
 * Seconds this match has been shown moving. A pause switches the canvas to
 * frames on demand and React Three Fiber then restarts its clock at zero: read
 * directly, it changed the gesture of every resting athlete in that frame and
 * kept changing them while the match stood still.
 */
export function presentationTime(owner: object, elapsed: number, running: boolean): number {
  let clock = clocks.get(owner);
  if (!clock) clocks.set(owner, (clock = { now: 0, seen: elapsed }));
  if (!Number.isFinite(elapsed)) return clock.now;
  const step = elapsed - clock.seen;
  clock.seen = elapsed;
  // Both bodies ask in the same frame; the second one finds nothing to add.
  if (running && step > 0) clock.now += Math.min(step, 0.1);
  return clock.now;
}

function momentFor(owner: object, id: string): Moment {
  let athletes = owners.get(owner);
  if (!athletes) owners.set(owner, (athletes = new Map()));
  let moment = athletes.get(id);
  if (!moment)
    athletes.set(id, (moment = { clip: null, since: 0, action: null, actionT: 0, seed: 0 }));
  return moment;
}

/** Real seconds since this athlete began the clip. Call it for every sample. */
export function clipAge(owner: object, id: string, clip: string, now: number): number {
  const moment = momentFor(owner, id);
  if (!Number.isFinite(now)) return 0;
  if (moment.clip !== clip || now < moment.since) {
    moment.clip = clip;
    moment.since = now;
  }
  return now - moment.since;
}

/** A number that stays the same from the start of an action to its end, so the
 * variant drawn for it does too. A rewound or repeated action draws again. */
export function actionMoment(
  owner: object,
  id: string,
  action: string | null,
  actionT: number,
  matchTime: number,
): number | undefined {
  const moment = momentFor(owner, id);
  if (action !== moment.action || actionT > moment.actionT + 0.001)
    // Team-mates who start together share it, and so join the same huddle.
    moment.seed = Number.isFinite(matchTime) ? Math.round(matchTime * 30) : 0;
  moment.action = action;
  moment.actionT = actionT;
  return action ? moment.seed : undefined;
}
