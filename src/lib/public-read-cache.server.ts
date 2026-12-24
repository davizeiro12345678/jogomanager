import { isFootballWorkerRuntime } from "./football-public-env.server";
import { createWorkerPublicCache } from "./worker-public-cache.server";

type CacheOptions = {
  ttlMs: number;
  maxEntries: number;
  loadTimeoutMs?: number;
  staleIfErrorMs?: number;
  maxConcurrentLoads?: number;
  now?: () => number;
};

type Entry<T> = {
  promise: Promise<T>;
  expiresAt: number;
  pending: boolean;
};

/**
 * Per-server-instance cache for public projections only. Authenticated saves,
 * permissions, balances and provider credentials must never enter this cache.
 * Both settled values and pending requests count towards its fixed capacity.
 */
export function createPublicReadCache<T>({
  ttlMs,
  maxEntries,
  loadTimeoutMs = 15_000,
  staleIfErrorMs = 0,
  maxConcurrentLoads = 16,
  now = Date.now,
}: CacheOptions) {
  if (
    !Number.isFinite(ttlMs) ||
    ttlMs <= 0 ||
    !Number.isInteger(maxEntries) ||
    maxEntries < 1 ||
    !Number.isFinite(loadTimeoutMs) ||
    loadTimeoutMs < 1 ||
    loadTimeoutMs > 2_147_483_647 ||
    !Number.isFinite(staleIfErrorMs) ||
    staleIfErrorMs < 0 ||
    !Number.isInteger(maxConcurrentLoads) ||
    maxConcurrentLoads < 1
  )
    throw new Error("Invalid public cache capacity or freshness.");
  const entries = new Map<string, Entry<T>>();
  let pendingLoads = 0;

  return {
    get size() {
      return entries.size;
    },
    get(key: string, load: () => Promise<T>): Promise<T> {
      const previous = entries.get(key);
      if (previous && (previous.pending || previous.expiresAt > now())) {
        entries.delete(key);
        entries.set(key, previous);
        return previous.promise;
      }
      // Evicting an entry does not cancel its database request. Track physical
      // loads separately so distinct-key bursts cannot bypass the capacity.
      const usableStale = () =>
        previous !== undefined &&
        !previous.pending &&
        staleIfErrorMs > 0 &&
        now() < previous.expiresAt + staleIfErrorMs;
      if (pendingLoads >= maxConcurrentLoads)
        return previous && usableStale()
          ? previous.promise
          : Promise.reject(new Error("Public data capacity temporarily unavailable."));
      entries.delete(key);
      while (entries.size >= maxEntries) entries.delete(entries.keys().next().value!);

      let timeout: ReturnType<typeof setTimeout>;
      const deadline = new Promise<never>((_, reject) => {
        timeout = setTimeout(
          () => reject(new Error("Public data request timed out.")),
          loadTimeoutMs,
        );
      });
      pendingLoads++;
      const upstream = Promise.resolve()
        .then(load)
        .then(
          (value) => {
            pendingLoads--;
            return value;
          },
          (error: unknown) => {
            pendingLoads--;
            throw error;
          },
        );
      const entry: Entry<T> = {
        pending: true,
        expiresAt: 0,
        promise: Promise.race([upstream, deadline]),
      };
      entry.promise = entry.promise.then(
        (value) => {
          clearTimeout(timeout);
          // A late request must not resurrect an evicted key or replace a
          // newer request for the same key after capacity eviction.
          if (entries.get(key) === entry) {
            entry.pending = false;
            entry.expiresAt = now() + ttlMs;
          }
          return value;
        },
        (error: unknown) => {
          clearTimeout(timeout);
          // Preserve only a complete previously successful projection, with
          // the original freshness deadline. Never cache a partial response.
          if (previous && usableStale()) {
            if (entries.get(key) === entry) entries.set(key, previous);
            return previous.promise;
          }
          if (entries.get(key) === entry) entries.delete(key);
          throw error;
        },
      );
      entries.set(key, entry);
      return entry.promise;
    },
  };
}

// Separate namespaces prevent unrelated public projections from sharing a key.
// Freshness is deliberately short for sports data; the browser's existing
// private server-function responses continue to use Cache-Control: no-store.
const publicCaches = {
  assets: createPublicReadCache<unknown>({
    ttlMs: 60 * 60_000,
    maxEntries: 1,
    staleIfErrorMs: 24 * 60 * 60_000,
  }),
  squad: createPublicReadCache<unknown>({ ttlMs: 10 * 60_000, maxEntries: 64 }),
  market: createPublicReadCache<unknown>({ ttlMs: 30_000, maxEntries: 256 }),
  league: createPublicReadCache<unknown>({ ttlMs: 5 * 60_000, maxEntries: 16 }),
  club: createPublicReadCache<unknown>({ ttlMs: 5 * 60_000, maxEntries: 128 }),
  digest: createPublicReadCache<unknown>({ ttlMs: 5 * 60_000, maxEntries: 1 }),
};

const workerCaches = {
  assets: createWorkerPublicCache<unknown>({
    ttlMs: 60 * 60_000,
    maxEntries: 1,
    staleIfErrorMs: 24 * 60 * 60_000,
  }),
  squad: createWorkerPublicCache<unknown>({
    ttlMs: 10 * 60_000,
    maxEntries: 64,
    staleIfErrorMs: 0,
  }),
  market: createWorkerPublicCache<unknown>({ ttlMs: 30_000, maxEntries: 256, staleIfErrorMs: 0 }),
  league: createWorkerPublicCache<unknown>({
    ttlMs: 5 * 60_000,
    maxEntries: 16,
    staleIfErrorMs: 0,
  }),
  club: createWorkerPublicCache<unknown>({ ttlMs: 5 * 60_000, maxEntries: 128, staleIfErrorMs: 0 }),
  digest: createWorkerPublicCache<unknown>({ ttlMs: 5 * 60_000, maxEntries: 1, staleIfErrorMs: 0 }),
};

export function cachedPublicRead<T>(
  namespace: keyof typeof publicCaches,
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  if (isFootballWorkerRuntime()) return workerCaches[namespace].get(key, load) as Promise<T>;
  return publicCaches[namespace].get(key, load) as Promise<T>;
}
