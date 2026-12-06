import { PUBLIC_SEARCH_PAGES, responseIndexingPolicy } from "./public-indexing";
import { isPublicContentPath } from "./public-content-routes";
import { hasSensitiveCookie } from "./anonymous-cookie";

/** Supplied only by the outer server entry, never copied from an incoming header. */
export const CSP_NONCE_HEADER = "x-manager-csp-nonce";

export function createCspNonce() {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes));
}

// Cloudflare injects its bot-management challenge and its Access login page as
// scripts on the response it serves. A production audit of /new caught the
// challenge script being refused ("Refused to load the script
// 'https://super-pine-5ac6.cloudflareaccess.com/cdn-cgi/access/login/...'") and
// the challenge never resolving, which leaves a visitor stuck on a half-drawn
// page. Both hosts are the edge's own security surface, not third-party content.
const CLOUDFLARE_CHALLENGE_SOURCES =
  "https://challenges.cloudflare.com https://*.cloudflareaccess.com";
const STRICT_SCRIPT_SOURCES = `'self' https://js.stripe.com https://*.posthog.com https://*.i.posthog.com https://www.googletagmanager.com https://www.google-analytics.com https://static.cloudflareinsights.com ${CLOUDFLARE_CHALLENGE_SOURCES}`;
// Candidate connection policy. Observe browser violations before enforcing it:
// authentication, checkout and multiplayer must all pass in isolated staging.
const AUDITED_CONNECT_SOURCES = [
  "connect-src 'self'",
  "https://*.jogomanager.com",
  "wss://*.jogomanager.com",
  "https://football-manager.app",
  "https://*.supabase.co",
  "wss://*.supabase.co",
  "https://api.stripe.com",
  "https://*.stripe.com",
  "https://*.posthog.com",
  "https://*.i.posthog.com",
  "https://www.google-analytics.com",
  "https://*.google-analytics.com",
  "https://www.googletagmanager.com",
  "https://challenges.cloudflare.com",
  "https://*.cloudflareaccess.com",
].join(" ");
const COMMON_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "script-src-attr 'none'",
  "manifest-src 'self'",
  "form-action 'self' https://*.stripe.com",
  // Apply to the whole SPA shell: a public entry can navigate into a private screen.
  "frame-ancestors 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob: https:",
  "connect-src 'self' blob: data: https: wss:",
  "worker-src 'self' blob:",
  `frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com ${CLOUDFLARE_CHALLENGE_SOURCES}`,
];

const PRIVATE_PATH =
  /^(?:\/api\/|\/_serverFn\/(?!assets\/)|\/lovable\/|\/checkout\/|\/auth(?:\/|$)|\/cadastro(?:\/|$)|\/mcp(?:\/|$))/;
const HASHED_PATH =
  /(?:^\/(?:assets|_build|_serverFn\/assets)\/|-[A-Za-z0-9_]{8}\.(?:js|mjs|css|woff2)$)/;
const PUBLIC_STATIC = /\.(?:png|jpe?g|webp|avif|gif|svg|ico|ttf|woff2?|webmanifest|txt)$/i;

/** Works for SSR, JSON, redirects and errors, including immutable upstream headers. */
export function secureResponse(
  response: Response,
  request: Request,
  nonce?: string,
  viteDev = false,
): Response {
  const headers = new Headers(response.headers);
  const contentType = (headers.get("content-type") ?? "").toLowerCase();
  const url = new URL(request.url);
  headers.set("x-content-type-options", "nosniff");
  headers.set("referrer-policy", "strict-origin-when-cross-origin");
  headers.set(
    "permissions-policy",
    'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(self "https://js.stripe.com"), usb=()',
  );
  // CORP limits cross-site no-cors embedding of our resources without requiring
  // cross-origin isolation (COEP), which can break Stripe, OAuth and media.
  headers.set("cross-origin-resource-policy", "same-site");
  headers.set("cross-origin-opener-policy", "same-origin-allow-popups");
  if (url.protocol === "https:")
    headers.set("strict-transport-security", "max-age=63072000; includeSubDomains; preload");
  if (contentType.includes("text/html")) {
    // Keep broad connections in enforcement until staging confirms the candidate.
    const enforceConnectAllowlist = process.env["CSP_ENFORCE_CONNECT_ALLOWLIST"] === "1";
    const auditedDirectives = COMMON_CSP.map((directive) =>
      directive.startsWith("connect-src ") ? AUDITED_CONNECT_SOURCES : directive,
    );
    // Keep older clients aligned with the enforced CSP, not a separate edge policy.
    headers.set("x-frame-options", "SAMEORIGIN");
    // Validate the header token before reflecting it into any policy. A missing
    // or malformed nonce must never enable inline script execution.
    const validNonce = nonce && /^[A-Za-z0-9+/]{32}$/.test(nonce) ? nonce : undefined;
    const strictScript = `script-src ${STRICT_SCRIPT_SOURCES} 'wasm-unsafe-eval'${validNonce ? ` 'nonce-${validNonce}'` : ""}`;
    // Vite's refresh preamble is injected outside the production SSR pipeline.
    // Only the development middleware can request this exception.
    const scripts = viteDev
      ? `script-src ${STRICT_SCRIPT_SOURCES} 'unsafe-inline' 'wasm-unsafe-eval'`
      : strictScript;
    headers.set(
      "content-security-policy",
      [
        ...(enforceConnectAllowlist ? auditedDirectives : COMMON_CSP),
        scripts,
        ...(url.protocol === "https:" ? ["upgrade-insecure-requests"] : []),
      ].join("; "),
    );
    headers.set(
      "content-security-policy-report-only",
      [...auditedDirectives, strictScript].join("; "),
    );
    // HTML contains a request-unique CSP nonce. Do not let Cloudflare's
    // response cache serve it before this Worker can rotate the nonce.
    // A separate, opt-in internal Cache API stores a private sanitized copy.
    headers.set("cloudflare-cdn-cache-control", "no-store");
    headers.set("cdn-cache-control", "no-store");
  }
  const indexing =
    response.status >= 400
      ? "noindex, nofollow"
      : responseIndexingPolicy(url.pathname, contentType);
  if (indexing) headers.set("x-robots-tag", indexing);
  else if (
    response.status === 200 &&
    (request.method === "GET" || request.method === "HEAD") &&
    contentType.includes("text/html") &&
    PUBLIC_SEARCH_PAGES.includes(url.pathname.replace(/\/+$/, "") || "/") &&
    /^noindex\s*,\s*follow$/i.test(headers.get("x-robots-tag")?.trim() ?? "")
  ) {
    // An older SSR response can still carry the obsolete blanket noindex.
    // Clear only that exact stale directive on confirmed public 200 HTML.
    // Preserve errors, private pages and intentionally restrictive directives.
    headers.delete("x-robots-tag");
  }
  if (
    response.status >= 400 ||
    PRIVATE_PATH.test(url.pathname) ||
    (indexing && contentType.includes("text/html")) ||
    headers.has("set-cookie") ||
    request.headers.has("authorization") ||
    (contentType.includes("text/html") &&
      request.headers.has("cookie") &&
      (!isPublicContentPath(url.pathname) || hasSensitiveCookie(request.headers))) ||
    !["GET", "HEAD"].includes(request.method)
  ) {
    headers.set("cache-control", "no-store");
    // CDN-specific directives take precedence over Cache-Control at the edge.
    // Replace a conflicting upstream policy on every private/error response.
    headers.set("cdn-cache-control", "no-store");
    headers.set("cloudflare-cdn-cache-control", "no-store");
  } else if (
    response.status === 200 &&
    contentType.includes("text/html") &&
    isPublicContentPath(url.pathname) &&
    !/\b(?:private|no-store)\b/i.test(headers.get("cache-control") ?? "")
  ) {
    // Override the framework's default no-cache, not an explicit private policy.
    headers.set("cache-control", "public, max-age=0, s-maxage=300, stale-while-revalidate=86400");
  } else if (!headers.has("cache-control")) {
    const cache = HASHED_PATH.test(url.pathname)
      ? "public, max-age=31536000, immutable"
      : PUBLIC_STATIC.test(url.pathname)
        ? "public, max-age=86400, stale-while-revalidate=604800"
        : contentType.includes("text/html")
          ? // Browsers always revalidate; the edge may serve a 5-minute copy and
            // refresh it in the background. Public SSR HTML is identical for
            // every visitor (private paths/cookies/auth were excluded above),
            // and this removes the ~2 s SSR wait from first visits.
            "public, max-age=0, s-maxage=300, stale-while-revalidate=86400"
          : null;
    if (cache) headers.set("cache-control", cache);
  }
  return new Response(request.method === "HEAD" ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
