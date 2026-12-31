import { useEffect, useState } from "react";

import { loadMoreLeagues, moreLeaguesReady } from "@/game/data/more-leagues";

/**
 * The leagues that do not come with the first download. A list shown before them
 * would hide leagues and call the missing ones by another name.
 */
export function useMoreLeagues() {
  const [state, setState] = useState<"loading" | "ready" | "failed">(() =>
    moreLeaguesReady() ? "ready" : "loading",
  );
  // Each press of "try again" goes back to loading, and that asks for them again.
  useEffect(() => {
    if (state !== "loading") return;
    let active = true;
    const settle = (next: "ready" | "failed") => () => {
      if (active) setState(next);
    };
    void loadMoreLeagues().then(settle("ready"), settle("failed"));
    return () => {
      active = false;
    };
  }, [state]);
  return { state, retry: () => setState("loading") };
}
