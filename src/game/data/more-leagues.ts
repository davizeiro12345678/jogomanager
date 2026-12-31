/**
 * Leagues that do not travel with the first download. This file is the light door: it may sit
 * in any entry route. The clubs come by `import()`, in `more-leagues-install.ts`.
 *
 * Wait for `loadMoreLeagues()` before listing leagues, opening a save or computing a season:
 * until then `getLeague` answers another league for these ids.
 */
import { MORE_LEAGUE_ID_LIST } from "./more-league-ids.generated";

export const MORE_LEAGUE_IDS: ReadonlySet<string> = new Set(
  MORE_LEAGUE_ID_LIST ? MORE_LEAGUE_ID_LIST.split(" ") : [],
);

/** Sent on the page when the clubs arrive, so the player's own edits are applied to them too. */
const ARRIVED = "db-catalog-updated";

let ready = false;
let pending: Promise<void> | undefined;

export const moreLeaguesReady = () => ready;

/** Safe to call many times. A failure rejects and leaves the next call free to try again. */
export function loadMoreLeagues(): Promise<void> {
  if (ready) return Promise.resolve();
  return (pending ??= import("./more-leagues-install")
    .then(({ installMoreLeagues }) => {
      const changed = installMoreLeagues();
      ready = true;
      if (changed && typeof window !== "undefined") window.dispatchEvent(new Event(ARRIVED));
    })
    .catch((error: unknown) => {
      pending = undefined;
      throw error;
    }));
}
