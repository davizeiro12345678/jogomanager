import { useCallback, useEffect, useState } from "react";

import { claimMoment, type Moment, noteTold } from "./special-moment-rules";

/** The browser may refuse its storage; then nothing is remembered nor shown. */
function deviceStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Follows a story (a career, a match) and hands over the moment to show, if
 * any. It reads after the screen is drawn and only writes its own note of what
 * was shown, so saving the career never waits for it.
 */
export function useSpecialMoment(
  story: string,
  at: number,
  moments: readonly Moment[],
  /** The page already tells its results: they are noted and no card is shown. */
  told = false,
) {
  const [moment, setMoment] = useState<Moment | null>(null);
  const events = moments.map(({ id }) => id).join("\n");
  useEffect(() => {
    const storage = deviceStorage();
    if (!storage) return;
    if (told) return noteTold(storage, story, at, moments);
    const next = claimMoment(storage, story, at, moments);
    if (next) setMoment(next);
    // `moments` is rebuilt on every render; its ids say whether it changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [story, at, events, told]);
  return { moment, done: useCallback(() => setMoment(null), []) };
}
