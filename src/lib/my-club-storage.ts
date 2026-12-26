import { scopedKey } from "./world-scope";
import type { MyClub } from "./myClub";

/** Reading a club identity must not initialize the mutable game catalogue. */
export function readMyClub(): MyClub | null {
  if (typeof window === "undefined") return null;
  try {
    const key = scopedKey("manager3d.myclub.v1");
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    try {
      const stored = JSON.parse(raw) as Partial<MyClub> | null;
      // The parts exist even when empty; `myClub` fills them for the screens that edit it.
      if (typeof stored?.id === "string" && stored.id && typeof stored.name === "string")
        return { crest: {}, kit: {}, stadium: {}, fans: {}, ...stored } as MyClub;
    } catch {
      /* Unreadable text is set aside below, like a record without identity. */
    }
    // Founding another club overwrites this key: keep what was there.
    window.localStorage.setItem(`${key}.damaged`, raw);
    return null;
  } catch {
    return null;
  }
}
