/** How long a prepared match waits for the effects still being downloaded. */
export const EFFECTS_GRACE_MS = 2000;

export interface OutputSwitchHost<Effects> {
  load: () => Promise<Effects>;
  /** Prepares the offscreen programs, or the canvas ones when effects leave. */
  prepare: (output: "composed" | "canvas", held: boolean, signal: AbortSignal) => Promise<unknown>;
  /** Declares where programs prepared from now on will be used. */
  compose: (composed: boolean) => void;
  show: (effects: Effects | null) => void;
  /** Lets an undrawn match draw on the canvas. */
  release: () => void;
}

/**
 * Moves the match between the plain canvas and the offscreen targets of the
 * postprocessing. Each direction needs its own programs, so the current output
 * stays until the next one is ready: turning effects off to relieve a slow
 * device must not freeze it. Every wait is bounded, because a download can hang
 * without failing.
 */
export function createOutputSwitch<Effects>(
  host: OutputSwitchHost<Effects>,
  startsHeld: boolean,
  /** A scene without effects also waits for its programs before the first picture. */
  preparesPlainStart = false,
) {
  let shown = false;
  let held = startsHeld;
  const release = () => {
    if (!held) return;
    held = false;
    host.release();
  };

  // Without its programs a match only stutters, but one that stays held is lost.
  const prepare: typeof host.prepare = async (...request) => {
    try {
      await host.prepare(...request);
    } catch {
      // The context can be lost while its materials compile.
    }
  };

  /** Draws without effects, after the canvas programs when the scene asked for them. */
  const releasePlain = async (signal: AbortSignal) => {
    host.compose(false);
    if (held && preparesPlainStart) {
      await prepare("canvas", true, signal);
      if (signal.aborted) return;
    }
    release();
  };

  const enable = async (signal: AbortSignal) => {
    if (shown) return;
    const loading = host.load().then(
      (effects) => ({ effects }),
      () => null,
    );
    // A running match draws on the canvas until the download ends, so nothing
    // may be prepared for the other output before that.
    let prepared = held;
    let plain: Promise<void> | undefined;
    if (held) {
      host.compose(true);
      await prepare("composed", true, signal);
      if (signal.aborted) return;
    }
    const grace = held
      ? setTimeout(() => {
          if (signal.aborted) return;
          prepared = false;
          plain = releasePlain(signal);
        }, EFFECTS_GRACE_MS)
      : undefined;
    const loaded = await loading;
    clearTimeout(grace);
    // Two preparations at once would mix the programs of two outputs.
    await plain;
    if (signal.aborted) return;
    if (!loaded) {
      // The match stays playable on the canvas without its effects.
      await releasePlain(signal);
      return;
    }
    if (!prepared) {
      host.compose(true);
      await prepare("composed", false, signal);
      if (signal.aborted) return;
    }
    shown = true;
    held = false;
    host.show(loaded.effects);
  };

  const disable = async (signal: AbortSignal) => {
    if (shown) {
      await prepare("canvas", false, signal);
      if (signal.aborted) return;
      shown = false;
      host.compose(false);
      host.show(null);
      return;
    }
    await releasePlain(signal);
  };

  return { set: (enabled: boolean, signal: AbortSignal) => (enabled ? enable : disable)(signal) };
}
