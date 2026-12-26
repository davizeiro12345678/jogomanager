import { get, set } from "idb-keyval";

import { asideKey, samePersistedValue, type LocalOwnerId } from "./store";

/** Keeps a copy before it is replaced; false when that could not be confirmed. */
export async function setCareerCopyAside(
  state: unknown,
  label: string,
  owner: LocalOwnerId | undefined = null,
): Promise<boolean> {
  try {
    const list =
      (await get<{ at: number; label: string; state: unknown }[]>(asideKey(owner))) ?? [];
    if (list.some((copy) => samePersistedValue(copy.state, state))) return true;
    await set(asideKey(owner), [{ at: Date.now(), label, state }, ...list]);
    const kept = await get<{ state: unknown }[]>(asideKey(owner));
    return samePersistedValue(kept?.[0]?.state, state);
  } catch {
    return false;
  }
}
