/**
 * A durable mark per career compartment, next to the epoch. It changes only when
 * the stored copy changes, so a tab can tell that another one saved after it
 * read, and the next opening knows which of the two copies is the newest.
 */
import { localOwnerScope, type LocalOwnerId } from "./offline/store";

export interface CopyStamp {
  id: string;
  at: number;
  /** Where the latest copy was confirmed: the database, the mirror or both. */
  where: "both" | "idb" | "mirror";
}

export function copyStampKey(owner: LocalOwnerId | undefined = null) {
  return `manager3d.career.v2.${localOwnerScope(owner)}.stamp`;
}

/** Null for saves older than the stamp and for blocked storage. */
export function readCopyStamp(owner: LocalOwnerId | undefined = null): CopyStamp | null {
  try {
    const value = JSON.parse(
      window.localStorage.getItem(copyStampKey(owner)) ?? "null",
    ) as Partial<CopyStamp> | null;
    return value && typeof value.id === "string" && value.id ? (value as CopyStamp) : null;
  } catch {
    return null;
  }
}

/** A mark that cannot be written is removed: a stale one would point at the old copy. */
export function writeCopyStamp(
  owner: LocalOwnerId | undefined,
  where: CopyStamp["where"],
): string | null {
  const stamp: CopyStamp = { id: crypto.randomUUID(), at: Date.now(), where };
  try {
    window.localStorage.setItem(copyStampKey(owner), JSON.stringify(stamp));
    return stamp.id;
  } catch {
    try {
      window.localStorage.removeItem(copyStampKey(owner));
    } catch {
      /* Blocked storage holds no mark at all. */
    }
    return null;
  }
}
