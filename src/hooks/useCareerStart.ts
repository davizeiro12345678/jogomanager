import { useEffect, useRef, useState } from "react";

import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { startCareerAnalyticsId } from "@/lib/career-analytics-id";
import { canCreateCareer } from "@/lib/career-hydration";
import { isSandboxSlot } from "@/lib/career-slot";
import { activeWorldId } from "@/lib/world-scope";

/** Why a new career did not start; each screen explains it in its own words. */
export type CareerStartFailure = "replace" | "create" | "prepare";

/**
 * The career engine and the clubs' world: names, squads, attributes, divisions.
 * Only the last press needs them, so the creation screens open without them.
 */
async function loadOpening() {
  const [{ initCareer }, { startWorldForNewCareer, switchWorld }] = await Promise.all([
    import("@/game/career"),
    import("@/lib/world"),
  ]);
  return { initCareer, startWorldForNewCareer, switchWorld };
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
 * it. The new one is then put together first, because that can fail, and the
 * stored one is deleted before the new one is saved: otherwise the server would
 * treat the fresh season-1 save as stale and restore the old one.
 */
export function useCareerStart() {
  const { career, retry, status, create, reset, sync, signedIn } = useCareer();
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

  /** `build` may throw: nothing stored was touched yet, and the old world comes back. */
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
    let returnToOldWorld = () => {};
    try {
      // Nothing stored is touched before both are here.
      const [opening] = await Promise.all([loadOpening(), warmUp?.()]);
      if (!reachable()) return false;
      const oldWorld = activeWorldId();
      returnToOldWorld = () => opening.switchWorld(oldWorld);
      const next = build(opening);
      if (career && replace) {
        const outcome = await reset();
        if (!outcome.ok) {
          returnToOldWorld();
          return fail(isReplaceRefused(outcome.reason) ? "replace" : "prepare");
        }
      }
      if (!reachable()) return false;
      if (!(await create(next))) return fail("create");
      // One number per device: free play must not take the normal career's.
      if (!isSandboxSlot()) startCareerAnalyticsId();
      // The agreement was for the old career; it must not reach the new one.
      if (mounted.current) setReplace(false);
      return true;
    } catch {
      returnToOldWorld();
      return fail("prepare");
    } finally {
      busy.current = false;
      if (mounted.current) setStarting(false);
    }
  }

  return {
    hasCareer: career !== null,
    signedIn,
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
