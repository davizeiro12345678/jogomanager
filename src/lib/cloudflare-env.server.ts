import {
  selectSupabaseRuntimeEnvironment,
  type SupabaseRuntimeEnvironment,
} from "@/integrations/supabase/runtime-environment.server";

export type ServerEnvSource = Record<string, string | undefined>;

// Native Workers bindings are unavailable in browser and Node/Vitest previews.
let nativeWorkerBindings: Record<string, unknown> | undefined;
if (import.meta.env.SSR) {
  try {
    nativeWorkerBindings = (await import("cloudflare:workers")).env as Record<string, unknown>;
  } catch {
    // Local Node and Vitest runtimes do not expose cloudflare:workers.
  }
}

/**
 * Recover adapter-attached bindings from the *current* request only.
 * Nitro may attach runtime.cloudflare to the Request even when the
 * cloudflare:workers dynamic import is unavailable in a preview bundle.
 * No request header, cookie, URL, or global mutable cache is trusted here.
 */
export function requestCloudflareBindings(request: Request): Record<string, unknown> | undefined {
  const attached = (
    request as Request & {
      runtime?: { name?: string; cloudflare?: { env?: unknown } };
    }
  ).runtime;
  // Nitro can attach the Cloudflare runtime without a name in some adapters.
  // Request.runtime is an in-process server property, never read from HTTP headers.
  const bindings =
    attached && (attached.name === "cloudflare" || attached.name === undefined)
      ? attached.cloudflare?.env
      : undefined;
  return bindings && typeof bindings === "object"
    ? (bindings as Record<string, unknown>)
    : undefined;
}

function readNonEmptyString(
  source: Record<string, unknown> | undefined,
  key: string,
): string | undefined {
  if (!source) return undefined;
  const value = source[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function collectStringBindings(
  target: ServerEnvSource,
  bindings: Record<string, unknown> | undefined,
): void {
  if (!bindings) return;
  for (const [key, value] of Object.entries(bindings)) {
    if (typeof value === "string" && value.length > 0) {
      target[key] = value;
    }
  }
}

export function resolveServerEnvValue(
  key: string,
  options: {
    request?: Request;
    workerBindings?: Record<string, unknown>;
    nodeEnv?: ServerEnvSource;
  } = {},
): string | undefined {
  const requestBindings = options.request ? requestCloudflareBindings(options.request) : undefined;
  const fromRequest = readNonEmptyString(requestBindings, key);
  if (fromRequest !== undefined) return fromRequest;

  const fromWorker = readNonEmptyString(options.workerBindings, key);
  if (fromWorker !== undefined) return fromWorker;

  return readNonEmptyString(options.nodeEnv, key);
}

/**
 * Resolve a server environment variable safely across:
 * 1. Per-request Cloudflare adapter bindings (`request.runtime.cloudflare.env`)
 * 2. Native Worker bindings (`import("cloudflare:workers").env`)
 * 3. Node / Vitest `process.env` fallback
 */
export function getServerEnv(key: string, request?: Request): string | undefined {
  const nodeEnv = typeof process !== "undefined" ? process.env : undefined;
  return resolveServerEnvValue(key, {
    ...(request ? { request } : {}),
    ...(nativeWorkerBindings ? { workerBindings: nativeWorkerBindings } : {}),
    ...(nodeEnv ? { nodeEnv } : {}),
  });
}

export function requireServerEnv(key: string, request?: Request): string {
  const value = getServerEnv(key, request);
  if (!value) throw new Error(`${key} is not configured`);
  return value;
}

export function resolveServerEnvironmentRecord(
  options: {
    request?: Request;
    workerBindings?: Record<string, unknown>;
    nodeEnv?: ServerEnvSource;
  } = {},
): ServerEnvSource {
  const merged: ServerEnvSource = {};
  if (options.nodeEnv) {
    for (const [key, value] of Object.entries(options.nodeEnv)) {
      if (typeof value === "string" && value.length > 0) {
        merged[key] = value;
      }
    }
  }
  collectStringBindings(merged, options.workerBindings);
  if (options.request) {
    collectStringBindings(merged, requestCloudflareBindings(options.request));
  }
  return merged;
}

/**
 * Snapshot of resolved server environment bindings with Worker bindings taking
 * precedence over Node `process.env`.
 */
export function getServerEnvObject(request?: Request): ServerEnvSource {
  const nodeEnv = typeof process !== "undefined" ? process.env : undefined;
  return resolveServerEnvironmentRecord({
    ...(request ? { request } : {}),
    ...(nativeWorkerBindings ? { workerBindings: nativeWorkerBindings } : {}),
    ...(nodeEnv ? { nodeEnv } : {}),
  });
}

/**
 * Project-isolated Supabase server environment resolution (prevents mixing
 * Worker `SUPABASE_URL` with a stale `process.env` key from another project).
 */
export function getSupabaseServerEnv(request?: Request): SupabaseRuntimeEnvironment {
  const nodeEnv: SupabaseRuntimeEnvironment = typeof process !== "undefined" ? process.env : {};
  let environment = selectSupabaseRuntimeEnvironment(nodeEnv, nativeWorkerBindings);
  if (request) {
    environment = selectSupabaseRuntimeEnvironment(environment, requestCloudflareBindings(request));
  }
  return environment;
}
