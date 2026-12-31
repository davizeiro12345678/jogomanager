import { useState } from "react";

const kept = new Map<string, unknown>();

/**
 * A choice of how to look at a page: a filter, an order. It stays while the game
 * is open, so opening a story and coming back does not start the search again.
 * Nothing of the career goes here; that belongs to its save.
 */
export function useKeptState<T extends string | number>(name: string, first: T) {
  const [value, setValue] = useState<T>(() => (kept.get(name) as T | undefined) ?? first);
  const keep = (next: T) => {
    kept.set(name, next);
    setValue(next);
  };
  return [value, keep] as const;
}
