/**
 * Random, non-personal identifier for the current local career, used only to
 * group analytics events. It is never derived from the manager name or account.
 */
import { isSandboxSlot } from "@/lib/career-slot";

const STORAGE_KEY = "jm.career-analytics-id";

function randomId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Call when a new career is created so its events get a fresh identifier. */
export function startCareerAnalyticsId(): string {
  const id = randomId();
  markCareerCreatedThisSession("coach", id);
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Private mode: the id still lives for this call.
  }
  return id;
}

export function careerAnalyticsId(): string {
  // The number kept on the device is the normal career's.
  if (isSandboxSlot()) return randomId();
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) return existing;
    // A career saved before ids existed: give it one without calling it new.
    const id = randomId();
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    return randomId();
  }
}

export function existingCareerAnalyticsId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

type CareerKind = "coach" | "player";
const createdKey = (kind: CareerKind, id: string) => `jm.career-created:${kind}:${id}`;
const returnedKey = (kind: CareerKind, id: string) => `jm.career-returned:${kind}:${id}`;

/** Remember a career created in this browser session so opening it is not a "return". */
export function markCareerCreatedThisSession(kind: CareerKind, id: string) {
  try {
    sessionStorage.setItem(createdKey(kind, id), "1");
  } catch {
    // Storage blocked: nothing to remember.
  }
}

/**
 * True the first time an existing saved career is opened in a new browser
 * session; false for careers created in this session and for repeat opens.
 */
export function claimCareerReturn(kind: CareerKind, id: string): boolean {
  if (isSandboxSlot()) return false;
  try {
    if (sessionStorage.getItem(createdKey(kind, id))) return false;
    if (sessionStorage.getItem(returnedKey(kind, id))) return false;
    sessionStorage.setItem(returnedKey(kind, id), "1");
    return true;
  } catch {
    return false;
  }
}
