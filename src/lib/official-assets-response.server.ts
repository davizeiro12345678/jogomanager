import type { OfficialAssets } from "./football.functions";

type EdgeCache = {
  match(key: Request): Promise<Response | undefined>;
  put(key: Request, response: Response): Promise<void>;
};

type WaitUntilFn = (promise: Promise<unknown>) => void;

type ExecutionContextLike = {
  waitUntil?: WaitUntilFn | undefined;
};

type CloudflareRequest = Request & {
  runtime?: {
    name?: string | undefined;
    cloudflare?: { context?: ExecutionContextLike | undefined } | undefined;
  };
  waitUntil?: WaitUntilFn | undefined;
};

const EDGE_TTL_SECONDS = 300;

function extractWaitUntil(candidate: unknown): WaitUntilFn | undefined {
  if (typeof candidate === "function") return candidate as WaitUntilFn;
  if (
    typeof candidate === "object" &&
    candidate !== null &&
    "waitUntil" in candidate &&
    typeof (candidate as ExecutionContextLike).waitUntil === "function"
  ) {
    return (candidate as ExecutionContextLike).waitUntil!.bind(candidate);
  }
  return undefined;
}

export function officialAssetsWaitUntil(
  request: Request,
  context?: unknown,
): WaitUntilFn | undefined {
  const direct = extractWaitUntil(context);
  if (direct) return direct;
  if (typeof context === "object" && context !== null && "cloudflare" in context) {
    const nested = extractWaitUntil(
      (context as { cloudflare?: { context?: unknown } }).cloudflare?.context,
    );
    if (nested) return nested;
  }
  const attached = (request as CloudflareRequest).runtime;
  if (attached && (attached.name === "cloudflare" || attached.name === undefined)) {
    const cfWaitUntil = extractWaitUntil(attached.cloudflare?.context);
    if (cfWaitUntil) return cfWaitUntil;
  }
  const reqWaitUntil = (request as CloudflareRequest).waitUntil;
  return typeof reqWaitUntil === "function" ? reqWaitUntil.bind(request) : undefined;
}

/** Catalog data is anonymous and independent of query, cookies and authorization.
 * Cache a complete response per origin, never a promise or request-owned stream.
 * The existing loader retains its bounded stale policy; the edge TTL is short. */
export async function serveOfficialAssets(
  request: Request,
  load: () => Promise<OfficialAssets>,
  cache?: EdgeCache,
  executionContext?: ExecutionContextLike | WaitUntilFn | undefined,
): Promise<Response> {
  const key = new Request(new URL("/api/public/football-assets?cache-version=3", request.url), {
    method: "GET",
  });
  if (cache) {
    try {
      const hit = await cache.match(key);
      if (hit?.ok) return hit;
    } catch {
      // Edge cache is optional; never make availability depend on it.
    }
  }
  let catalog: OfficialAssets;
  try {
    catalog = await load();
  } catch {
    console.warn("[football-assets] complete public catalog unavailable");
    return Response.json(
      { error: "Catálogo temporariamente indisponível." },
      { status: 503, headers: { "cache-control": "no-store", "retry-after": "30" } },
    );
  }
  const nonempty = Object.keys(catalog.crests).length > 0 || Object.keys(catalog.kits).length > 0;
  const response = Response.json(catalog, {
    headers: { "cache-control": nonempty ? `public, max-age=${EDGE_TTL_SECONDS}` : "no-store" },
  });
  if (cache && nonempty) {
    try {
      const cachedResponse = response.clone();
      const cacheWrite = Promise.resolve(cache.put(key, cachedResponse)).catch(() => {
        // Cache writes must not turn a successful catalog read into an error.
      });
      const waitUntil = officialAssetsWaitUntil(request, executionContext);
      if (waitUntil) {
        waitUntil(cacheWrite);
      } else {
        await cacheWrite;
      }
    } catch {
      // Cache writes must not turn a successful catalog read into an error.
    }
  }
  return response;
}

export function officialAssetsEdgeCache(): EdgeCache | undefined {
  return typeof caches === "undefined"
    ? undefined
    : (caches as CacheStorage & { default?: Cache }).default;
}
