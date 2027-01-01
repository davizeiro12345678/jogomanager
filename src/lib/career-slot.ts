import type { CareerState, SandboxState } from "@/game/types";

/**
 * Which career this tab has open: the normal one, or the free-play one that
 * lives only on this device. A new tab always opens the normal career.
 */
const KEY = "manager3d.career.slot";
const OWNER = "sandbox~";

let slot: "normal" | "sandbox" | undefined;

export function isSandboxSlot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    slot ??= window.sessionStorage.getItem(KEY) === "sandbox" ? "sandbox" : "normal";
  } catch {
    slot = "normal";
  }
  return slot === "sandbox";
}

/** A device key that both careers use: free play gets its own copy of it. */
export const slotKey = (key: string) => (isSandboxSlot() ? `${key}.sandbox` : key);

/** The free-play compartment of an account, or of a visitor. Never an account id. */
export const sandboxOwner = (account: string | null) => `${OWNER}${account ?? "guest"}`;

export const isSandboxOwner = (owner: string | null | undefined) =>
  owner?.startsWith(OWNER) ?? false;

/**
 * Changes the career of this tab and reloads, so that no club, query, worker or
 * paid effect of one mode is left in memory for the other. Throws when the
 * browser refuses the storage: the career that is open then stays open.
 */
export function openSlot(next: "normal" | "sandbox", to: string) {
  if (next === "sandbox") window.sessionStorage.setItem(KEY, next);
  else window.sessionStorage.removeItem(KEY);
  window.location.assign(to);
}

const NEW_SANDBOX: SandboxState = { v: 1, rival: 0, safe: true };

/**
 * The save as this tab may keep it. Whatever is opened in free play carries its
 * mark for good, and a marked save is never kept as the normal career (null).
 */
export function careerForSlot(career: CareerState): CareerState | null {
  if (isSandboxSlot()) return career.sandbox ? career : { ...career, sandbox: NEW_SANDBOX };
  return career.sandbox ? null : career;
}
