import { clear } from "idb-keyval";

/**
 * Empties the browser's database, where the career, its older copies and what
 * waits to be sent live. False when it could not. Apart from the store because
 * every page that opens a career loads that one.
 */
export async function wipeDatabase(): Promise<boolean> {
  try {
    await clear();
    return true;
  } catch {
    return false;
  }
}
