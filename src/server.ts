import "./lib/error-capture.server";
import { createAnonymousEdgeHtmlCache } from "./lib/public-html-edge-cache";
import { compressPublicHtml } from "./lib/public-html-compression";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { publicPageRedirect } from "./lib/public-page-redirects";
import { CSP_NONCE_HEADER, createCspNonce, secureResponse } from "./lib/security-headers";
import { requestLanguage } from "./i18n/language-choice";
import { prepareLanguage } from "./i18n/language-loader";
import "./i18n/pages/server";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

type SecuredResponseMeta = {
  nonce: string | undefined;
  viteDev: boolean;
  env: unknown;
};

const SECURED_RESPONSES_KEY = Symbol.for("jogomanager.securedResponses");

function getSecuredResponses(): WeakMap<Response, SecuredResponseMeta> {
  const store = globalThis as typeof globalThis & {
    [SECURED_RESPONSES_KEY]?: WeakMap<Response, SecuredResponseMeta>;
  };
  return (store[SECURED_RESPONSES_KEY] ??= new WeakMap());
}

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(
  response: Response,
  nonce?: string,
): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(nonce), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

/** The words follow the reader, so no shared cache may hand one language to everybody. */
function deliverPage(response: Response, request: Request): Response {
  if (response.headers.get("content-type")?.toLowerCase().startsWith("text/html"))
    response.headers.append("vary", "Accept-Language");
  return compressPublicHtml(response, request);
}

/**
 * Nitro's Cloudflare adapter attaches env and context to request.runtime,
 * then its lazy SSR service calls fetch(request) with no extra arguments.
 * Recover only that trusted adapter-owned per-request context; globals such as
 * __env__ are shared between requests and can race under concurrency.
 */
export function resolveWorkerRuntimeContext(request: Request, env: unknown, ctx: unknown) {
  const runtime = (
    request as Request & {
      runtime?: { name?: string; cloudflare?: { env?: unknown; context?: unknown } };
    }
  ).runtime;
  const attached = runtime?.name === "cloudflare" ? runtime.cloudflare : undefined;
  return { env: env ?? attached?.env, ctx: ctx ?? attached?.context };
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // The duration only covers initial handler/response creation, not streamed body completion.
    const ssrStart = performance.now();
    let entryLoadMs = 0;
    let handlerMs = 0;
    const measured = (response: Response): Response => {
      const durationMs = Math.max(0, performance.now() - ssrStart);
      // secureResponse already builds a fresh mutable response; no extra copy.
      // Cold entry import and route-level SSR are distinct latency sources.
      // Duration ends when headers are ready; streamed body is not included.
      response.headers.append(
        "server-timing",
        `app;dur=${durationMs.toFixed(1)}, entry;dur=${entryLoadMs.toFixed(1)}, ssr;dur=${handlerMs.toFixed(1)}`,
      );
      return response;
    };
    const nonce = createCspNonce();
    const platform = resolveWorkerRuntimeContext(request, env, ctx);
    let verifiedRequest: Request | undefined;
    const protect = (response: Response) => {
      const store = getSecuredResponses();
      const existing = store.get(response);
      if (
        existing &&
        existing.nonce === nonce &&
        existing.viteDev === false &&
        existing.env === platform.env
      ) {
        return response;
      }
      const secured = secureResponse(
        response,
        verifiedRequest ?? new Request("https://jogomanager.invalid/", { method: "GET" }),
        nonce,
        false,
        platform.env,
      );
      store.set(secured, { nonce, viteDev: false, env: platform.env });
      return secured;
    };
    try {
      // Rebuild from public fields: a cross-realm Request may not be cloneable.
      // Never trust a client-provided CSP nonce, or forwarded host/proto outside origin.
      const headers = new Headers(request.headers);
      headers.set(CSP_NONCE_HEADER, nonce);
      const requestUrl = new URL(request.url);
      const isCloudflareRuntime =
        (request as { runtime?: { name?: string } }).runtime?.name === "cloudflare" ||
        request.headers.has("cf-ray") ||
        "cf" in request;
      if (isCloudflareRuntime) {
        headers.set("x-forwarded-host", requestUrl.host);
        headers.set("x-forwarded-proto", requestUrl.protocol.slice(0, -1));
      }
      const init: RequestInit & { duplex?: "half" } = { method: request.method, headers };
      if (request.method !== "GET" && request.method !== "HEAD" && request.body) {
        init.body = request.body;
        init.duplex = "half";
      }
      verifiedRequest = new Request(request.url, init);
      if (platform.env !== undefined || platform.ctx !== undefined) {
        Object.defineProperty(verifiedRequest, "runtime", {
          value: {
            name: "cloudflare",
            cloudflare: { env: platform.env, context: platform.ctx },
          },
          configurable: true,
        });
      }
      const edgeCache = createAnonymousEdgeHtmlCache(verifiedRequest, platform.env, platform.ctx);
      const redirect = publicPageRedirect(verifiedRequest);
      if (redirect) return measured(protect(redirect));
      // The cache is consulted inside the Worker, after checking all request
      // cookies, so authenticated and personalized requests always execute SSR.
      if (edgeCache) {
        const cached = await edgeCache.read(nonce);
        if (cached) {
          const hit = measured(protect(cached));
          hit.headers.set("x-jgm-edge-html-cache", "HIT");
          return deliverPage(hit, verifiedRequest);
        }
      }
      const loadStart = performance.now();
      const handler = await getServerEntry();
      await prepareLanguage(requestLanguage(verifiedRequest.headers));
      entryLoadMs = performance.now() - loadStart;
      const handlerStart = performance.now();
      const response = await handler.fetch(verifiedRequest, platform.env, platform.ctx);
      handlerMs = performance.now() - handlerStart;
      const protectedResponse = measured(
        protect(await normalizeCatastrophicSsrResponse(response, nonce)),
      );
      if (edgeCache) {
        edgeCache.store(protectedResponse);
        protectedResponse.headers.set("x-jgm-edge-html-cache", "MISS");
      }
      return deliverPage(protectedResponse, verifiedRequest);
    } catch (error) {
      console.error(error);
      const errorResponse = new Response(renderErrorPage(nonce), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
      return measured(protect(errorResponse));
    }
  },
};
