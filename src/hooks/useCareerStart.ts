import { useEffect, useRef, useState } from "react";

import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { startCareerAnalyticsId } from "@/lib/career-analytics-id";
import { canCreateCareer } from "@/lib/career-hydration";

/** Why a new career did not start; each screen explains it in its own words. */
export type CareerStartFailure = "replace" | "create" | "prepare";

/**
 * The career engine and the clubs' world: names, squads, attributes, divisions.
 * Only the last press needs them, so the creation screens open without them.
 */
async function loadOpening() {
  const [{ initCareer }, { startWorldForNewCareer }] = await Promise.all([
    import("@/game/career"),
    import("@/lib/world"),
  ]);
  return { initCareer, startWorldForNewCareer };
}
export type CareerOpening = Awaited<ReturnType<typeof loadOpening>>;

/** Asked for on the step before, so the last press does not wait for a download. */
export function preloadCareerOpening() {
  void loadOpening().catch(() => undefined);
}

const isReplaceRefused = (reason: string) =>
  reason === "preflight" || reason === "lock_unavailable";

/**
 * Starts a manager career without ever writing over a saved one by surprise:
 * while there is a career, nothing happens until the person agrees to replace
 * it, and the stored one is deleted first. Otherwise the server would treat the
 * fresh season-1 save as stale and restore the old one.
 */
export function useCareerStart() {
  const { career, retry, status, create, reset, sync } = useCareer();
  const live = useRef({ status, sync });
  live.current = { status, sync };
  const [replace, setReplace] = useState(false);
  const [starting, setStarting] = useState(false);
  const [failure, setFailure] = useState<CareerStartFailure | null>(null);
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const settled = () => live.current.sync !== "pending" && live.current.sync !== "syncing";
  const reachable = () => {
    const now = live.current.status;
    return mounted.current && settled() && !/^(?:loading|offline|error)$/.test(now);
  };
  const allowed = () =>
    settled() &&
    canCreateCareer({ status: live.current.status, hasCareer: career !== null, replace });

  /** `build` runs only when the place for the new career is free. */
  async function start(
    build: (opening: CareerOpening) => CareerState,
    warmUp?: () => Promise<unknown>,
  ) {
    if (busy.current || !allowed()) return false;
    busy.current = true;
    setStarting(true);
    setFailure(null);
    const fail = (why: CareerStartFailure) => {
      if (mounted.current) setFailure(why);
      return false;
    };
    try {
      // Nothing stored is touched before both are here.
      const [opening] = await Promise.all([loadOpening(), warmUp?.()]);
      if (!reachable()) return false;
      if (career && replace) {
        const outcome = await reset();
        if (!outcome.ok) return fail(isReplaceRefused(outcome.reason) ? "replace" : "prepare");
      }
      if (!reachable()) return false;
      if (!(await create(build(opening)))) return fail("create");
      startCareerAnalyticsId();
      // The agreement was for the old career; it must not reach the new one.
      if (mounted.current) setReplace(false);
      return true;
    } catch {
      return fail("prepare");
    } finally {
      busy.current = false;
      if (mounted.current) setStarting(false);
    }
  }

  return {
    hasCareer: career !== null,
    status,
    offline: status !== "loading" && (status === "offline" || sync === "offline"),
    retry,
    replace,
    setReplace,
    allowed: allowed(),
    starting,
    failure,
    clearFailure: () => setFailure(null),
    start,
  };
}
