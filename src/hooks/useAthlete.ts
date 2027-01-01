import { useCallback, useEffect, useRef, useState } from "react";

import type { PlayerCareerState } from "@/game/player-career/types";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { isSandboxSlot } from "@/lib/career-slot";
import {
  ATHLETE_SLOTS,
  archiveAthleteConflictBackup,
  acknowledgeQueuedAthleteSync,
  athleteIsOnline,
  deferQueuedAthleteSync,
  deleteAthlete,
  dueQueuedAthleteSync,
  hasAthleteLocalDeletion,
  hasQueuedAthleteSync,
  hydrateAthlete,
  isAthleteSlot,
  listAthleteSyncQueue,
  listAthletes,
  queueAthleteDelete,
  queueAthleteSave,
  readAthlete,
  readAthleteEnvelope,
  readAthleteBackup,
  readAthleteCloudRevision,
  readAthleteConflictBackup,
  readAthleteSentRevision,
  recordAthleteCloudRevision,
  writeAthlete,
  type AthleteSlot,
} from "@/lib/player-career-store";
import {
  deleteAthleteCloud,
  loadAthletesCloud,
  saveAthleteCloud,
} from "@/lib/player-career.functions";

const ATHLETE_SYNC_POLL_MS = 30_000;
const ATHLETE_SYNC_DEBOUNCE_MS = 1_500;

/** The database gives the fields back in its own order, so order cannot tell two saves apart. */
function inFieldOrder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(inFieldOrder);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, field]) => [key, inFieldOrder(field)]),
  );
}

/**
 * How this device's athlete, with nothing waiting to be sent, stands next to the
 * account's. "behind" is only what the account already had and another device
 * played on from; everything else that differs is for the player to decide. A copy
 * that could not enter the queue, on a full disk, never reached the account.
 */
function compareWithCloud(
  local: PlayerCareerState,
  cloud: PlayerCareerState,
  known: number | null,
  revision: number,
  owner: string,
): "same" | "behind" | "staleAnswer" | "conflict" {
  if (JSON.stringify(inFieldOrder(local)) === JSON.stringify(inFieldOrder(cloud))) return "same";
  if (known === null || known === revision) return "conflict";
  if (revision < known) return "staleAnswer";
  const reached =
    cloud.season > local.season || (cloud.season === local.season && cloud.week >= local.week);
  const kept = localRevision(cloud.slot, owner);
  const sent = kept !== undefined && kept === readAthleteSentRevision(cloud.slot, owner);
  return cloud.seed === local.seed && reached && sent ? "behind" : "conflict";
}

const localRevision = (slot: AthleteSlot, owner: string) =>
  readAthleteEnvelope(slot, owner)?.revision;

/** Follows the account's athlete. A copy the player already chose to keep stays. */
function catchUp(cloud: PlayerCareerState, slot: AthleteSlot, revision: number, owner: string) {
  if (!readAthleteConflictBackup(slot, owner) && !archiveAthleteConflictBackup(slot, owner))
    return false;
  const envelope = writeAthlete(cloud, owner);
  return !!envelope && recordAthleteCloudRevision(slot, revision, owner, envelope.revision);
}

type AthleteFlushResult = { pending: boolean; failed: boolean; conflict: boolean };
const pendingFlushes = new Map<string, Promise<AthleteFlushResult>>();

/** Serialize flushes for each signed-in account; failed entries remain in the durable outbox. */
function flushAthleteSync(owner: string): Promise<AthleteFlushResult> {
  const inFlight = pendingFlushes.get(owner);
  if (inFlight) return inFlight;

  const flush = (async (): Promise<AthleteFlushResult> => {
    if (!athleteIsOnline()) {
      return {
        pending: listAthleteSyncQueue(owner).entries.length > 0,
        failed: false,
        conflict: false,
      };
    }
    let failed = false;
    let conflict = false;
    let remoteSnapshot: Awaited<ReturnType<typeof loadAthletesCloud>> | null = null;
    for (const entry of dueQueuedAthleteSync(owner)) {
      try {
        let expectedRevision = readAthleteCloudRevision(entry.slot, owner);
        if (expectedRevision === null) {
          // A queue created offline cannot assume that a pre-existing cloud slot is its parent.
          remoteSnapshot ??= await loadAthletesCloud();
          if (remoteSnapshot.some((row) => row.slot === entry.slot)) {
            failed = true;
            conflict = true;
            deferQueuedAthleteSync(entry.operationId, owner);
            continue;
          }
          if (!recordAthleteCloudRevision(entry.slot, 0, owner)) {
            throw new Error("Unable to persist cloud baseline");
          }
          expectedRevision = 0;
        }

        const { slot, state } = entry;
        const save = (expectedRevision: number) =>
          saveAthleteCloud({ data: { slot, state: state!, expectedRevision } });
        const remove = (expectedRevision: number) =>
          deleteAthleteCloud({ data: { slot, expectedRevision } });

        let result = await (entry.operation === "save" ? save : remove)(expectedRevision);
        // Refused though no other device changed it: the slot still holds the
        // athlete that was deleted here, so that deletion goes first.
        if (
          entry.afterDelete &&
          result.status === "conflict" &&
          result.revision === expectedRevision
        ) {
          result = await remove(expectedRevision);
          if (result.status === "applied") {
            if (!recordAthleteCloudRevision(slot, result.revision, owner)) {
              throw new Error("Unable to persist cloud acknowledgement");
            }
            result = await save(result.revision);
          }
        }

        if (result.status === "conflict") {
          conflict = true;
          failed = true;
          deferQueuedAthleteSync(entry.operationId, owner);
          continue;
        }
        const sent = entry.operation === "save" ? entry.revision : undefined;
        if (!recordAthleteCloudRevision(entry.slot, result.revision, owner, sent)) {
          throw new Error("Unable to persist cloud acknowledgement");
        }
        acknowledgeQueuedAthleteSync(entry.operationId, owner);
      } catch {
        deferQueuedAthleteSync(entry.operationId, owner);
        failed = true;
      }
    }
    return {
      pending: listAthleteSyncQueue(owner).entries.length > 0,
      failed,
      conflict,
    };
  })();

  pendingFlushes.set(owner, flush);
  void flush.finally(() => pendingFlushes.delete(owner));
  return flush;
}

/** What happened to the slots; the screens say it in the reader's language. */
export type AthleteSlotsNotice =
  | "conflict"
  | "cloudDeleted"
  | "cloudInvalid"
  | "localWrite"
  | "cloudUnreachable"
  | "removePending"
  | "notQueued"
  | "removeConflict"
  | "noBackup"
  | "restoreFailed"
  | "restoredOffline"
  | "restoredConflict";

/** Lista os 3 espaços de atleta. A nuvem só substitui o local se for mais nova. */
export function useAthleteSlots() {
  const userId = useAuthUserId();
  const owner = userId ?? null;
  const currentUser = useRef<string | null | undefined>(userId);
  currentUser.current = userId;
  const epoch = useRef(0);
  const [slots, setSlots] = useState<(PlayerCareerState | null)[] | null>(null);
  const [error, setError] = useState<AthleteSlotsNotice | null>(null);

  const refresh = useCallback(
    (requestedOwner = owner) => {
      if (currentUser.current === requestedOwner) setSlots(listAthletes(requestedOwner));
    },
    [owner],
  );

  useEffect(() => {
    const currentEpoch = ++epoch.current;
    let disposed = false;
    setError(null);
    if (userId === undefined) {
      setSlots(null);
      return;
    }

    refresh(owner);
    if (!userId) return;

    void loadAthletesCloud()
      .then((rows) => {
        if (disposed || epoch.current !== currentEpoch || currentUser.current !== userId) return;
        const remoteSlots = new Set<(typeof ATHLETE_SLOTS)[number]>();

        for (const row of rows) {
          if (!isAthleteSlot(row.slot)) continue;
          remoteSlots.add(row.slot);
          const local = readAthlete(row.slot, userId);
          const pending = hasQueuedAthleteSync(row.slot, userId);
          const locallyDeleted = hasAthleteLocalDeletion(row.slot, userId);
          if (pending) {
            // Never update the CAS baseline while a local offline mutation is waiting.
            if (readAthleteCloudRevision(row.slot, userId) === null) {
              setError("conflict");
            }
            continue;
          }
          if (row.deleted) {
            const knownRevision = readAthleteCloudRevision(row.slot, userId);
            if (local || (locallyDeleted && knownRevision !== row.revision)) {
              setError("cloudDeleted");
            } else {
              recordAthleteCloudRevision(row.slot, row.revision, userId);
            }
            continue;
          }

          let parsed: unknown;
          try {
            parsed = JSON.parse(row.state);
          } catch {
            setError("cloudInvalid");
            continue;
          }
          const cloud = hydrateAthlete(parsed);
          if (!cloud || cloud.slot !== row.slot) {
            setError("cloudInvalid");
            continue;
          }
          if (!local && !locallyDeleted) {
            const persisted = writeAthlete(cloud, userId);
            if (!persisted) {
              setError("localWrite");
              continue;
            }
            recordAthleteCloudRevision(row.slot, row.revision, userId, persisted.revision);
            continue;
          }
          const known = readAthleteCloudRevision(row.slot, userId);
          const copy = local
            ? compareWithCloud(local, cloud, known, row.revision, userId)
            : "conflict";
          if (copy === "same")
            recordAthleteCloudRevision(
              row.slot,
              row.revision,
              userId,
              localRevision(row.slot, userId),
            );
          else if (copy === "conflict") setError("conflict");
          else if (copy === "behind" && !catchUp(cloud, row.slot, row.revision, userId))
            setError("localWrite");
        }

        for (const slot of ATHLETE_SLOTS) {
          if (remoteSlots.has(slot) || hasQueuedAthleteSync(slot, userId)) continue;
          const existingRevision = readAthleteCloudRevision(slot, userId);
          if (existingRevision !== null && existingRevision !== 0) {
            setError("cloudDeleted");
            continue;
          }
          const envelope = readAthleteEnvelope(slot, userId);
          if (!recordAthleteCloudRevision(slot, 0, userId)) continue;
          if (envelope) void queueAthleteSave(envelope, userId);
        }
        refresh(userId);
        void flushAthleteSync(userId);
      })
      .catch(() => {
        if (!disposed && currentUser.current === userId) {
          setError("cloudUnreachable");
        }
      });
    return () => {
      disposed = true;
    };
  }, [userId, owner, refresh]);

  const remove = useCallback(
    async (slot: number) => {
      if (userId === undefined) return;
      const removeOwner = owner;
      const removeUser = userId;
      const tombstone = deleteAthlete(slot, removeOwner);
      refresh(removeOwner);
      if (!removeUser) return;
      if (!tombstone || !queueAthleteDelete(tombstone, removeUser)) {
        if (currentUser.current === removeUser) {
          setError("notQueued");
        }
        return;
      }

      const result = await flushAthleteSync(removeUser).catch(() => ({
        pending: true,
        failed: true,
        conflict: false,
      }));
      if (currentUser.current === removeUser && (result.pending || result.failed)) {
        setError(result.conflict ? "removeConflict" : "removePending");
      }
    },
    [owner, refresh, userId],
  );

  const restore = useCallback(
    (slot: number) => {
      if (userId === undefined || !isAthleteSlot(slot)) return;
      const backup = readAthleteBackup(slot, owner);
      if (!backup) {
        setError("noBackup");
        return;
      }
      const envelope = writeAthlete(backup, owner);
      if (!envelope) {
        setError("restoreFailed");
        return;
      }
      if (userId && !queueAthleteSave(envelope, userId)) {
        setError("notQueued");
      }
      refresh(owner);
      if (userId) {
        void flushAthleteSync(userId)
          .then((result) => {
            if (currentUser.current === userId && result.conflict) {
              setError("restoredConflict");
            }
          })
          .catch(() => {
            if (currentUser.current === userId) {
              setError("restoredOffline");
            }
          });
      }
    },
    [owner, refresh, userId],
  );

  return { slots, error, remove, restore, signedIn: !!userId };
}

export function useAthlete(slot: number) {
  const userId = useAuthUserId();
  const owner = userId ?? null;
  const currentUser = useRef<string | null | undefined>(userId);
  currentUser.current = userId;
  const [state, setState] = useState<PlayerCareerState | null | undefined>(undefined);
  const [syncError, setSyncError] = useState(false);
  const [syncConflict, setSyncConflict] = useState(false);
  /** The last progress is only on the screen: this device had no room for it. */
  const [saveFailed, setSaveFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** The stored copy this screen goes on from; another tab may have saved a newer one. */
  const seen = useRef<number | null>(null);
  const stored = useCallback(
    () => (userId !== undefined && isAthleteSlot(slot) ? readAthleteEnvelope(slot, owner) : null),
    [owner, slot, userId],
  );

  useEffect(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    setSyncError(false);
    setSyncConflict(false);
    setSaveFailed(false);
    if (userId === undefined) {
      setState(undefined);
      return;
    }
    setState(readAthlete(slot, owner));
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, [owner, slot, userId]);

  // Whatever put this athlete on the screen, the disk holds the same copy now.
  useEffect(() => {
    seen.current = stored()?.revision ?? null;
  }, [state, stored]);

  // Another tab saved, created or deleted him: read him again instead of going on behind.
  useEffect(() => {
    const onStorage = () => {
      const kept = stored();
      if ((kept?.revision ?? null) === seen.current) return;
      setSaveFailed(false);
      setState(kept?.state ?? null);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [stored]);

  useEffect(() => {
    if (!userId || !isAthleteSlot(slot)) return;
    let disposed = false;
    void loadAthletesCloud()
      .then((rows) => {
        if (disposed || currentUser.current !== userId) return;
        const row = rows.find((item) => item.slot === slot);
        const local = readAthlete(slot, userId);
        const pending = hasQueuedAthleteSync(slot, userId);
        if (!row) {
          if (readAthleteCloudRevision(slot, userId) === null) {
            recordAthleteCloudRevision(slot, 0, userId);
          }
          if (local && !pending) {
            const envelope = readAthleteEnvelope(slot, userId);
            if (envelope) queueAthleteSave(envelope, userId);
          }
          return;
        }
        if (pending) {
          if (readAthleteCloudRevision(slot, userId) === null) setSyncConflict(true);
          return;
        }
        if (row.deleted) {
          if (local) setSyncConflict(true);
          else recordAthleteCloudRevision(slot, row.revision, userId);
          return;
        }
        let remote: unknown;
        try {
          remote = JSON.parse(row.state);
        } catch {
          setSyncError(true);
          return;
        }
        const cloud = hydrateAthlete(remote);
        if (!cloud || cloud.slot !== slot) {
          setSyncError(true);
          return;
        }
        if (!local && !hasAthleteLocalDeletion(slot, userId)) {
          const envelope = writeAthlete(cloud, userId);
          if (envelope) {
            recordAthleteCloudRevision(slot, row.revision, userId, envelope.revision);
            setState(cloud);
          } else setSyncError(true);
          return;
        }
        const known = readAthleteCloudRevision(slot, userId);
        const copy = local
          ? compareWithCloud(local, cloud, known, row.revision, userId)
          : "conflict";
        if (copy === "same") {
          recordAthleteCloudRevision(slot, row.revision, userId, localRevision(slot, userId));
        } else if (copy === "behind") {
          if (catchUp(cloud, slot, row.revision, userId)) setState(cloud);
          else setSyncError(true);
        } else if (copy === "conflict") {
          setSyncConflict(true);
          setSyncError(true);
        }
      })
      .catch(() => {
        if (!disposed && currentUser.current === userId) setSyncError(true);
      });
    return () => {
      disposed = true;
    };
  }, [slot, userId]);

  useEffect(() => {
    if (!userId) return;
    let disposed = false;
    const syncPending = () => {
      void flushAthleteSync(userId)
        .then((result) => {
          if (!disposed && currentUser.current === userId)
            setSyncError(result.pending || result.failed);
          if (!disposed && currentUser.current === userId)
            setSyncConflict((previous) => previous || result.conflict);
        })
        .catch(() => {
          if (!disposed && currentUser.current === userId) setSyncError(true);
        });
    };
    syncPending();
    window.addEventListener("online", syncPending);
    const retryTimer = window.setInterval(syncPending, ATHLETE_SYNC_POLL_MS);
    return () => {
      disposed = true;
      window.removeEventListener("online", syncPending);
      window.clearInterval(retryTimer);
    };
  }, [userId]);

  /** False when this device could not store it, or another tab went on without this one. */
  const commit = useCallback(
    (next: PlayerCareerState): boolean => {
      // The athlete is part of the normal game, and free play may have changed the
      // strength of the clubs that decide his matches.
      if (userId === undefined || isSandboxSlot()) return false;
      const commitOwner = owner;
      const commitUser = userId;
      const kept = stored();
      if (next.slot === slot && (kept?.revision ?? null) !== seen.current) {
        setState(kept?.state ?? null);
        void import("@/lib/career-save-recovery")
          .then(({ warnCareerCopy }) => warnCareerCopy("otherTab"))
          .catch(() => undefined);
        return false;
      }
      const envelope = writeAthlete(next, commitOwner);
      if (envelope && next.slot === slot) seen.current = envelope.revision;
      setState(envelope?.state ?? next);
      setSaveFailed(!envelope);
      if (!envelope) return false;
      if (!commitUser) return true;
      if (!queueAthleteSave(envelope, commitUser)) {
        setSyncError(true);
        return true;
      }

      setSyncError(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (currentUser.current !== commitUser) return;
        void flushAthleteSync(commitUser)
          .then((result) => {
            if (currentUser.current === commitUser) {
              setSyncError(result.pending || result.failed);
              setSyncConflict((previous) => previous || result.conflict);
            }
          })
          .catch(() => {
            if (currentUser.current === commitUser) setSyncError(true);
          });
      }, ATHLETE_SYNC_DEBOUNCE_MS);
      return true;
    },
    [owner, slot, stored, userId],
  );

  const resolveWithCloud = useCallback(async (): Promise<boolean> => {
    if (!userId || !isAthleteSlot(slot) || currentUser.current !== userId) return false;
    try {
      // Wait for an in-flight write, then obtain a fresh cloud version.
      await pendingFlushes.get(userId);
      const rows = await loadAthletesCloud();
      if (currentUser.current !== userId) return false;
      const remote = rows.find((row) => row.slot === slot);
      if (!remote) {
        setSyncError(true);
        return false;
      }
      const previousRevision = readAthleteCloudRevision(slot, userId);
      if (previousRevision !== null && remote.revision < previousRevision) {
        setSyncError(true);
        return false;
      }
      let hydrated: PlayerCareerState | null = null;
      if (!remote.deleted) {
        try {
          hydrated = hydrateAthlete(JSON.parse(remote.state));
        } catch {
          setSyncError(true);
          return false;
        }
        if (!hydrated || hydrated.slot !== slot) {
          setSyncError(true);
          return false;
        }
      }

      // First persist a private recovery copy: never lose the discarded local version.
      if (!archiveAthleteConflictBackup(slot, userId)) {
        setSyncError(true);
        return false;
      }
      const queued = hasQueuedAthleteSync(slot, userId);
      if (queued && !acknowledgeQueuedAthleteSync(queued.operationId, userId)) {
        setSyncError(true);
        return false;
      }
      if (remote.deleted) {
        if (readAthlete(slot, userId) && !deleteAthlete(slot, userId)) {
          setSyncError(true);
          return false;
        }
        setState(null);
      } else if (hydrated) {
        const envelope = writeAthlete(hydrated, userId);
        if (!envelope) {
          setSyncError(true);
          return false;
        }
        setState(envelope.state);
      }
      const sent = remote.deleted ? undefined : localRevision(slot, userId);
      if (!recordAthleteCloudRevision(slot, remote.revision, userId, sent)) {
        setSyncError(true);
        return false;
      }
      setSyncConflict(false);
      setSyncError(false);
      setSaveFailed(false);
      return true;
    } catch {
      setSyncError(true);
      return false;
    }
  }, [slot, userId]);

  return {
    state,
    commit,
    saveFailed,
    syncError,
    syncConflict,
    resolveWithCloud,
    signedIn: !!userId,
  };
}
