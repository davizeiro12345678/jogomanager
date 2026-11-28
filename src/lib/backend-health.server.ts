type Environment = Record<string, string | undefined>;

/**
 * Read the three health-check dependencies from native Cloudflare Worker
 * bindings when available. Nitro/Node previews may expose only process.env.
 * Never copy arbitrary Worker bindings into a public response or global state.
 */
export function selectBackendHealthEnvironment(
  nodeEnvironment: Environment,
  workerBindings?: Record<string, unknown>,
): Environment {
  if (!workerBindings) return nodeEnvironment;
  const selected = { ...nodeEnvironment };
  const names = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;
  const hasBinding = (name: (typeof names)[number]) => {
    const value = workerBindings[name];
    return typeof value === "string" && value.length > 0;
  };
  // Never inherit credentials from a different (or unidentified) project.
  // A partially configured Worker must fail closed, not borrow Node secrets.
  if (
    names.some(hasBinding) &&
    (!hasBinding("SUPABASE_URL") ||
      workerBindings["SUPABASE_URL"] !== nodeEnvironment["SUPABASE_URL"])
  ) {
    for (const name of names) delete selected[name];
  }
  for (const name of names) {
    if (hasBinding(name)) selected[name] = workerBindings[name] as string;
  }
  return selected;
}

/** Recover adapter-attached bindings from the *current* request only.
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

// Replaced by Vite from the checked-out Git revision. It is not a mutable Worker variable.
declare const __JOGOMANAGER_BUILD_COMMIT__: string | null;

/** Workerd implements only "follow" and "manual"; "error" throws a TypeError
 * before the request leaves the isolate, which made every production probe
 * report `auth_transport_error`. Manual keeps credentials off any redirect
 * target and lets the probe classify the hop itself. */
const PROBE_REDIRECT_MODE = "manual" as const;

function isRedirectHop(response: Response) {
  return response.type === "opaqueredirect" || (response.status >= 300 && response.status < 400);
}

/** Only a 2xx JSON body is evidence of a healthy backend. A redirect hop or an
 * HTML error page is an upstream failure, never a readiness signal. */
async function readProbeJson<T>(response: Response): Promise<T | null> {
  if (!response.ok || isRedirectHop(response)) return null;
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

/** Accept a service origin, not a URL containing credentials or request paths.
 * HTTP is supported only for local Supabase development on loopback.
 */
function backendOrigin(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (
      (url.protocol !== "https:" && !(url.protocol === "http:" && local)) ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

/** Check readiness without disclosing keys, URLs, provider responses or account data. */
export async function checkBackendHealth(env: Environment, fetcher: typeof fetch = fetch) {
  const configured = Boolean(env["SUPABASE_URL"] && env["SUPABASE_PUBLISHABLE_KEY"]);
  const origin = backendOrigin(env["SUPABASE_URL"]);
  let authReachable = false;
  let serverCredentialsValid = false;
  let databaseReachable = false;
  let failureStage = configured ? "auth_transport_error" : "missing_configuration";
  if (configured && !origin) failureStage = "invalid_backend_url";
  if (configured && origin) {
    try {
      const response = await fetcher(`${origin}/auth/v1/settings`, {
        headers: { apikey: env["SUPABASE_PUBLISHABLE_KEY"]! },
        signal: AbortSignal.timeout(5_000),
        cache: "no-store",
        redirect: PROBE_REDIRECT_MODE,
      });
      const settings = await readProbeJson<{ external?: unknown }>(response);
      authReachable = Boolean(
        settings && typeof settings.external === "object" && settings.external !== null,
      );
      failureStage =
        !response.ok || isRedirectHop(response)
          ? "auth_upstream_http_error"
          : authReachable
            ? "missing_service_role_key"
            : "auth_invalid_response";
    } catch {
      authReachable = false;
      failureStage = "auth_transport_error";
    }
  }
  const privateKey = env["SUPABASE_SERVICE_ROLE_KEY"];
  if (configured && origin && authReachable && privateKey) {
    const headers: Record<string, string> = { apikey: privateKey };
    // Legacy service-role keys are JWTs; current sb_secret_ keys use apikey only.
    if (privateKey.startsWith("eyJ")) headers["Authorization"] = `Bearer ${privateKey}`;
    try {
      const response = await fetcher(`${origin}/auth/v1/admin/users?per_page=1&page=1`, {
        headers,
        signal: AbortSignal.timeout(5_000),
        cache: "no-store",
        redirect: PROBE_REDIRECT_MODE,
      });
      const payload = await readProbeJson<{ users?: unknown }>(response);
      serverCredentialsValid = Boolean(payload && Array.isArray(payload.users));
      failureStage =
        response.status === 401 || response.status === 403
          ? "admin_credentials_rejected"
          : !response.ok || isRedirectHop(response)
            ? "admin_upstream_http_error"
            : serverCredentialsValid
              ? "database_unreachable"
              : "admin_invalid_response";
      // Discard the admin response; never expose account records in this endpoint.
      if (serverCredentialsValid) {
        const database = await fetcher(`${origin}/rest/v1/competitions?select=id&limit=1`, {
          headers,
          signal: AbortSignal.timeout(5_000),
          cache: "no-store",
          redirect: PROBE_REDIRECT_MODE,
        });
        databaseReachable = Array.isArray(await readProbeJson<unknown>(database));
        failureStage = databaseReachable ? "ready" : "database_unreachable";
      }
    } catch {
      databaseReachable = false;
      failureStage = "admin_or_database_transport_error";
    }
  }
  const ready = configured && authReachable && serverCredentialsValid && databaseReachable;
  return {
    status: ready ? "ready" : "degraded",
    // Only diagnostic categories; never include URLs, keys, exception strings or HTTP bodies.
    failureStage: ready ? null : failureStage,
    release: {
      commit:
        typeof __JOGOMANAGER_BUILD_COMMIT__ === "undefined" ? null : __JOGOMANAGER_BUILD_COMMIT__,
    },
    checks: {
      auth: authReachable,
      serverCredentials: serverCredentialsValid,
      database: databaseReachable,
    },
  } as const;
}
