import { createContext } from "react";

// Only one immutable batch may own a source hierarchy. An inactive outer
// wrapper leaves the existing local batches in charge.
export const StaticBatchOwner = createContext(false);

const commitListeners = new Set<() => void>();

/** Notify listeners (e.g. static shadow map bake) after a StaticBatch commits. */
export function onStaticBatchCommit(listener: () => void): () => void {
  commitListeners.add(listener);
  return () => {
    commitListeners.delete(listener);
  };
}

export function notifyStaticBatchCommit(): void {
  for (const listener of commitListeners) {
    listener();
  }
}
