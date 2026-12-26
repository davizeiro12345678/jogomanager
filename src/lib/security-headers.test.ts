import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { createCspNonce, readRuntimeFlag, secureResponse } from "./security-headers";
import { publicPageRedirect } from "./public-page-redirects";
import { renderErrorPage } from "./error-page";
import { constantTimeSecretMatch, extractBearerToken } from "./constant-time-secret";
const deps = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock("@tanstack/react-start/server-entry", () => ({ default: { fetch: deps.fetch } }));
import server, { resolveWorkerRuntimeContext } from "../server";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("outer response protection", () => {
  it("blocks inline HTML event handlers and external manifests in enforcement and report-only CSP", () => {
    for (const path of ["/", "/auth", "/checkout/return"]) {
      const response = secureResponse(
        new Response("<html></html>", { headers: { "content-type": "text/html" } }),
        new Request(`https://jogomanager.com${path}`),
        createCspNonce(),
      );
      for (const name of ["content-security-policy", "content-security-policy-report-only"]) {
        const policy = response.headers.get(name)!;
        expect(policy).toContain("script-src-attr 'none'");
        expect(policy).toContain("manifest-src 'self'");
        expect(policy).toContain("object-src 'none'");
      }
    }
  });

  it("limits all HTML entry points to same-origin framing without blocking outgoing Stripe frames", () => {
    // A public SPA entry can navigate to account screens without a new HTML response.
    for (const path of ["/", "/partida-rapida", "/auth", "/compras", "/checkout/return"]) {
      const response = secureResponse(
        new Response("<html></html>", {
          headers: { "content-type": "text/html", "x-frame-options": "ALLOWALL" },
        }),
        new Request(`https://jogomanager.com${path}`),
        createCspNonce(),
      );
      expect(response.headers.get("x-frame-options")).toBe("SAMEORIGIN");
      for (const name of ["content-security-policy", "content-security-policy-report-only"]) {
        const directives = response.headers.get(name)!.split("; ");
        expect(directives.filter((part) => part.startsWith("frame-ancestors "))).toEqual([
          "frame-ancestors 'self'",
        ]);
        expect(directives.find((part) => part.startsWith("frame-src "))).toContain(
          "https://checkout.stripe.com",
        );
      }
    }
  });

  it("enforces nonce-based inline scripts by default", () => {
    const nonce = createCspNonce();
    const response = secureResponse(
      new Response("<html></html>", { headers: { "content-type": "text/html" } }),
      new Request("https://jogomanager.com/auth"),
      nonce,
    );
    const policy = response.headers.get("content-security-policy")!;
    expect(policy).toContain(`'nonce-${nonce}'`);
    expect(policy).toContain("'wasm-unsafe-eval'");
    expect(policy).toContain("script-src-attr 'none'");
    expect(policy).not.toContain("'unsafe-inline' 'unsafe-eval'");
    const scripts = policy.split("; ").find((part) => part.startsWith("script-src "))!;
    expect(scripts).not.toContain("https://*.lovable.app");
    expect(scripts).not.toContain("https://cdn.gpteng.co");
    // The edge injects its challenge and Access login page as scripts; a CSP
    // that refuses them leaves the visitor on an unresolved challenge.
    expect(scripts).toContain("https://challenges.cloudflare.com");
    expect(scripts).toContain("https://*.cloudflareaccess.com");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it.each([undefined, "malformed"])("fails closed without a valid nonce (%s)", (nonce) => {
    const response = secureResponse(
      new Response("<html></html>", { headers: { "content-type": "text/html" } }),
      new Request("https://jogomanager.com/"),
      nonce,
    );
    const policy = response.headers.get("content-security-policy")!;
    const script = policy.split("; ").find((part) => part.startsWith("script-src "))!;
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(script).not.toContain("'nonce-");
  });

  it("limits report-only connect-src to explicit external service origins", () => {
    const response = secureResponse(
      new Response("<html></html>", { headers: { "content-type": "text/html" } }),
      new Request("https://jogomanager.com/auth"),
      createCspNonce(),
    );
    const report = response.headers.get("content-security-policy-report-only")!;
    const enforced = response.headers.get("content-security-policy")!;
    const reportConnect = report.split("; ").find((part) => part.startsWith("connect-src "))!;
    const enforcedConnect = enforced.split("; ").find((part) => part.startsWith("connect-src "))!;
    expect(reportConnect).toContain("https://*.supabase.co");
    expect(reportConnect).toContain("wss://*.supabase.co");
    expect(reportConnect).toContain("https://api.stripe.com");
    expect(reportConnect).toContain("https://*.jogomanager.com");
    for (const localScheme of ["blob:", "data:"]) {
      expect(reportConnect.split(/\s+/)).toContain(localScheme);
    }
    for (const insecureWildcard of ["https:", "wss:"]) {
      expect(reportConnect.split(/\s+/)).not.toContain(insecureWildcard);
    }
    // Keep the existing policy in force until a staging browser validates the allowlist.
    expect(enforcedConnect).toBe("connect-src 'self' blob: data: https: wss:");
  });

  it("can enforce the report-only connection allowlist with an isolated rollout flag", () => {
    vi.stubEnv("CSP_ENFORCE_CONNECT_ALLOWLIST", "1");
    try {
      const response = secureResponse(
        new Response("<html></html>", { headers: { "content-type": "text/html" } }),
        new Request("https://jogomanager.com/auth"),
        createCspNonce(),
      );
      const enforced = response.headers.get("content-security-policy")!;
      const report = response.headers.get("content-security-policy-report-only")!;
      const connectionRule = (policy: string) =>
        policy.split("; ").find((part) => part.startsWith("connect-src "));
      expect(connectionRule(enforced)).toBe(connectionRule(report));
      expect(connectionRule(enforced)).not.toContain("https: wss:");
    } finally {
      vi.unstubAllEnvs();
    }
  });
  it("sets same-site resource policy and preserves popup-based OAuth/Stripe without COEP", () => {
    for (const path of ["/", "/auth", "/checkout/return", "/api/health", "/sitemap.xml"]) {
      const response = secureResponse(
        new Response("fixture", { headers: { "content-type": "text/html" } }),
        new Request(`https://jogomanager.com${path}`),
      );
      expect(response.headers.get("cross-origin-resource-policy")).toBe("same-site");
      expect(response.headers.get("cross-origin-opener-policy")).toBe("same-origin-allow-popups");
      expect(response.headers.get("cross-origin-embedder-policy")).toBeNull();
    }
  });

  it("overrides higher-priority CDN cache headers on private and authenticated responses", () => {
    for (const path of ["/api/private/profile", "/auth", "/assets/public.js"]) {
      const response = secureResponse(
        new Response("private", {
          headers: {
            "cache-control": "public, max-age=3600",
            "cdn-cache-control": "public, s-maxage=86400",
            "cloudflare-cdn-cache-control": "public, max-age=86400",
          },
        }),
        new Request(`https://jogomanager.com${path}`, {
          headers: { authorization: "Bearer fixture" },
        }),
      );
      for (const header of ["cache-control", "cdn-cache-control", "cloudflare-cdn-cache-control"])
        expect(response.headers.get(header)).toBe("no-store");
    }
  });

  it("removes only stale noindex, follow from the six verified indexable public pages", async () => {
    const paths = [
      "/jogo-de-manager-de-futebol",
      "/tabelas",
      "/mercado-de-transferencias",
      "/melhores-formacoes",
      "/guia-de-scouting",
      "/dicas-de-gestao",
    ];
    for (const path of paths) {
      for (const method of ["GET", "HEAD"]) {
        const response = secureResponse(
          new Response("<html><h1>Public content</h1></html>", {
            status: 200,
            headers: {
              "content-type": "text/html; charset=utf-8",
              "x-robots-tag": "noindex, follow",
            },
          }),
          new Request(`https://jogomanager.com${path}?utm_source=test`, { method }),
        );
        expect(response.status, path).toBe(200);
        expect(response.headers.get("x-robots-tag"), `${method} ${path}`).toBeNull();
        expect(response.headers.get("x-content-type-options")).toBe("nosniff");
        if (method === "HEAD") expect(await response.text()).toBe("");
      }
    }
  });

  it("does not remove intentional indexing restrictions or index error/private responses", () => {
    const cases = [
      { path: "/auth", status: 200, incoming: "noindex, follow", expected: "noindex, nofollow" },
      {
        path: "/tabelas/brasileirao-serie-a",
        status: 500,
        incoming: "noindex, follow",
        expected: "noindex, nofollow",
      },
      {
        path: "/guia-de-scouting",
        status: 503,
        incoming: "noindex, follow",
        expected: "noindex, nofollow",
      },
      {
        path: "/guia-de-scouting",
        status: 302,
        incoming: "noindex, follow",
        expected: "noindex, follow",
      },
      {
        path: "/unknown-public-alias",
        status: 200,
        incoming: "noindex, follow",
        expected: "noindex, follow",
      },
      {
        path: "/melhores-formacoes",
        status: 200,
        incoming: "googlebot: noindex",
        expected: "googlebot: noindex",
      },
      {
        path: "/melhores-formacoes",
        status: 200,
        incoming: "nosnippet",
        expected: "nosnippet",
      },
    ];
    for (const entry of cases) {
      const response = secureResponse(
        new Response(null, {
          status: entry.status,
          headers: {
            "content-type": "text/html; charset=utf-8",
            "x-robots-tag": entry.incoming,
          },
        }),
        new Request(`https://jogomanager.com${entry.path}`),
      );
      expect(response.headers.get("x-robots-tag"), entry.path).toBe(entry.expected);
    }
  });

  it("keeps noindex on other methods, non-HTML and stronger directives", () => {
    const cases = [
      { method: "POST", contentType: "text/html", robots: "noindex, follow" },
      { method: "GET", contentType: "application/json", robots: "noindex, follow" },
      { method: "GET", contentType: "text/html", robots: "noindex, nofollow" },
      { method: "HEAD", contentType: "text/html", robots: "noindex" },
    ];
    for (const { method, contentType, robots } of cases) {
      const response = secureResponse(
        new Response("public resource", {
          status: 200,
          headers: { "content-type": contentType, "x-robots-tag": robots },
        }),
        new Request("https://jogomanager.com/melhores-formacoes", { method }),
      );
      expect(response.status).toBe(200);
      expect(response.headers.get("x-robots-tag"), `${method} ${contentType}`).toBe(robots);
    }
  });

  it("adds protections to recovered h3 failures and thrown failures", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    for (const fail of [false, true]) {
      deps.fetch.mockImplementation(async () => {
        if (fail) throw new Error("private details");
        return Response.json({ unhandled: true, message: "HTTPError" }, { status: 500 });
      });
      const response = await server.fetch(new Request("https://jogomanager.com/dashboard"), {}, {});
      expect(response.status).toBe(500);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("content-security-policy")).toContain("object-src 'none'");
      const html = await response.text();
      expect(html).toContain('lang="pt-BR"');
      expect(html).not.toContain("private details");
    }
  });
  it("replaces an incoming nonce and enforces the policy with the server nonce", async () => {
    deps.fetch.mockResolvedValue(
      new Response("<html></html>", { headers: { "content-type": "text/html" } }),
    );
    const response = await server.fetch(
      new Request("https://jogomanager.com/", { headers: { "x-manager-csp-nonce": "attacker" } }),
      {},
      {},
    );
    const request = deps.fetch.mock.calls.at(-1)![0] as Request;
    const nonce = request.headers.get("x-manager-csp-nonce");
    expect(nonce).toMatch(/^[A-Za-z0-9+/]{32}$/);
    expect(nonce).not.toBe("attacker");
    const policy = response.headers.get("content-security-policy")!;
    const script = policy.split("; ").find((part) => part.startsWith("script-src "))!;
    expect(script).toContain(`'nonce-${nonce}'`);
    expect(script).toContain("'wasm-unsafe-eval'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(createCspNonce()).not.toBe(nonce);
  });
  it("adds a same-site resource isolation policy to app responses without imposing COEP on OAuth or Stripe", () => {
    for (const path of ["/", "/auth", "/checkout/return", "/api/health", "/sitemap.xml"]) {
      const response = secureResponse(
        new Response("fixture", { headers: { "content-type": "text/html" } }),
        new Request(`https://jogomanager.com${path}`),
      );
      expect(response.headers.get("cross-origin-resource-policy"), path).toBe("same-site");
      expect(response.headers.get("cross-origin-opener-policy"), path).toBe(
        "same-origin-allow-popups",
      );
      expect(response.headers.get("cross-origin-embedder-policy"), path).toBeNull();
    }
  });

  it("disallows HTML event-handler scripts and limits web app manifests in both CSP modes", () => {
    for (const path of ["/", "/auth", "/checkout/return"]) {
      const response = secureResponse(
        new Response("<html></html>", {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
        new Request(`https://jogomanager.com${path}`),
        createCspNonce(),
      );
      for (const name of ["content-security-policy", "content-security-policy-report-only"]) {
        const csp = response.headers.get(name);
        expect(csp, `${path} ${name}`).toContain("script-src-attr 'none'");
        expect(csp, `${path} ${name}`).toContain("manifest-src 'self'");
        expect(csp, `${path} ${name}`).toContain("object-src 'none'");
      }
    }
  });

  it("exposes initial SSR duration without weakening private cache protection", async () => {
    deps.fetch.mockResolvedValue(
      new Response("<html></html>", {
        headers: { "content-type": "text/html" },
      }),
    );
    const response = await server.fetch(new Request("https://jogomanager.com/auth"), {}, {});
    expect(response.headers.get("server-timing")).toMatch(/app;dur=\d+(?:\.\d+)?/);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-security-policy")).toContain("object-src 'none'");
  });

  it("recovers per-request Cloudflare env and waitUntil when Nitro drops fetch arguments", async () => {
    const env = { PUBLIC_HTML_EDGE_CACHE_ENABLED: "0", TEST_BINDING: "scoped" };
    const context = { waitUntil: vi.fn() };
    const request = new Request("https://jogomanager.com/");
    Object.defineProperty(request, "runtime", {
      value: { name: "cloudflare", cloudflare: { env, context } },
    });
    expect(resolveWorkerRuntimeContext(request, undefined, undefined)).toEqual({
      env,
      ctx: context,
    });
    const explicitEnv = { TEST_BINDING: "explicit" };
    const explicitCtx = {};
    expect(resolveWorkerRuntimeContext(request, explicitEnv, explicitCtx)).toEqual({
      env: explicitEnv,
      ctx: explicitCtx,
    });
    deps.fetch.mockResolvedValue(
      new Response("<html></html>", { headers: { "content-type": "text/html" } }),
    );
    const response = await server.fetch(request, undefined, undefined);
    expect(response.status).toBe(200);
    const call = deps.fetch.mock.calls.at(-1)!;
    expect(call[1]).toBe(env);
    expect(call[2]).toBe(context);
  });

  it("rebuilds a cross-realm Request from public fields before SSR", async () => {
    deps.fetch.mockResolvedValue(new Response("ok", { headers: { "content-type": "text/html" } }));
    // h3/Vite may expose a Request-like object whose internal Undici state
    // cannot be cloned with `new Request(request)`. Its public request
    // contract is sufficient for the server entry.
    const crossRealmRequest = {
      url: "https://jogomanager.com/",
      method: "GET",
      headers: new Headers({ "x-manager-csp-nonce": "attacker" }),
      body: null,
    } as unknown as Request;

    const response = await server.fetch(crossRealmRequest, {}, {});
    const forwarded = deps.fetch.mock.calls.at(-1)![0] as Request;

    expect(response.status).toBe(200);
    expect(forwarded).toBeInstanceOf(Request);
    expect(forwarded.url).toBe("https://jogomanager.com/");
    expect(forwarded.headers.get("x-manager-csp-nonce")).not.toBe("attacker");
  });
  it("never caches private HTML, authorized responses, API errors or cookie-bearing responses", () => {
    for (const path of ["/dashboard", "/compras", "/auth", "/checkout/return"]) {
      expect(
        secureResponse(
          new Response("ok", {
            headers: { "content-type": "text/html", "cache-control": "public, max-age=3600" },
          }),
          new Request(`https://jogomanager.com${path}`),
        ).headers.get("cache-control"),
      ).toBe("no-store");
    }
    const error = secureResponse(
      Response.json({ error: true }, { status: 503 }),
      new Request("https://jogomanager.com/api/health"),
    );
    expect(error.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    const authorized = secureResponse(
      new Response("ok"),
      new Request("https://jogomanager.com/assets/public.js", {
        headers: { authorization: "Bearer fixture" },
      }),
    );
    expect(authorized.headers.get("cache-control")).toBe("no-store");
  });
  it("keeps an address outside the list of translated pages out of indexes and caches", () => {
    for (const address of ["/en", "/es", "/en/guides", "/es/guias", "/en/qualquer"]) {
      const response = secureResponse(
        new Response("<html></html>", { status: 404, headers: { "content-type": "text/html" } }),
        new Request(`https://jogomanager.com${address}`),
        createCspNonce(),
      );
      expect(response.status).toBe(404);
      expect(response.headers.get("x-robots-tag"), address).toBe("noindex, nofollow");
      for (const name of ["cache-control", "cdn-cache-control", "cloudflare-cdn-cache-control"])
        expect(response.headers.get(name), `${address} ${name}`).toBe("no-store");
    }
  });

  it("lets the edge keep public HTML for 5 minutes while browsers always revalidate", () => {
    const page = secureResponse(
      new Response("page", { headers: { "content-type": "text/html" } }),
      new Request("https://jogomanager.com/produtos"),
    );
    expect(page.headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=300, stale-while-revalidate=86400",
    );
  });
  it("overrides framework revalidation on anonymous public HTML only", () => {
    const run = (cache: string, headers: HeadersInit = {}, method = "GET") =>
      secureResponse(
        new Response("page", { headers: { "content-type": "text/html", "cache-control": cache } }),
        new Request("https://jogomanager.com/", { headers, method }),
      ).headers.get("cache-control");
    expect(run("no-cache, must-revalidate, max-age=0")).toContain("s-maxage=300");
    expect(run("private, max-age=0")).toBe("private, max-age=0");
    expect(run("no-store")).toBe("no-store");
    expect(run("no-cache", { cookie: "session=fixture" })).toBe("no-store");
    expect(run("no-cache", {}, "POST")).toBe("no-store");
  });
  it("preserves anonymous public caching for the Cloudflare bot cookie, but blocks real sessions", () => {
    const page = (cookie: string) =>
      secureResponse(
        new Response("public", { headers: { "content-type": "text/html" } }),
        new Request("https://jogomanager.com/", { headers: { cookie } }),
      );
    expect(page("__cf_bm=opaque-bot-token").headers.get("cache-control")).toContain("s-maxage=300");
    expect(page("__cf_bm=opaque-bot-token").headers.get("cdn-cache-control")).toBe("no-store");
    expect(page("__cf_bm=opaque-bot-token").headers.get("cloudflare-cdn-cache-control")).toBe(
      "no-store",
    );
    expect(page("__cf_bm=opaque-bot-token; session=secret").headers.get("cache-control")).toBe(
      "no-store",
    );
  });
  it("preserves static caching and public indexing and implements bodyless HEAD", async () => {
    const asset = secureResponse(
      new Response("asset"),
      new Request("https://jogomanager.com/assets/main-abc12345.js"),
    );
    expect(asset.headers.get("cache-control")).toContain("immutable");
    const page = secureResponse(
      new Response("page", { headers: { "content-type": "text/html" } }),
      new Request("http://localhost:3000/taticas-e-formacoes", { method: "HEAD" }),
    );
    expect(page.headers.get("x-robots-tag")).toBe("noindex, follow");
    expect(page.headers.get("strict-transport-security")).toBeNull();
    expect(await page.text()).toBe("");
  });
  it("consolidates retired URLs before SSR, preserving the safe method boundary", async () => {
    for (const [path, target] of [
      ["/gestao-financeira", "/dicas-de-gestao"],
      ["/soccer-manager-online/", "/jogo-de-manager-de-futebol"],
      ["/taticas-e-formacoes", "/melhores-formacoes"],
    ]) {
      const response = await server.fetch(
        new Request(`https://jogomanager.com${path}?utm_source=fixture`),
        {},
        {},
      );
      expect(response.status).toBe(301);
      expect(response.headers.get("location")).toBe(`${target}?utm_source=fixture`);
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    }
    expect(
      publicPageRedirect(
        new Request("https://jogomanager.com/taticas-e-formacoes", { method: "POST" }),
      ),
    ).toBeUndefined();
    expect(publicPageRedirect(new Request("https://jogomanager.com/constructor"))).toBeUndefined();
    expect(renderErrorPage()).not.toContain("onclick=");
  });

  it("reads runtime flags from Worker env before falling back to process.env", () => {
    vi.stubEnv("CSP_ENFORCE_CONNECT_ALLOWLIST", "1");
    expect(readRuntimeFlag(undefined, "CSP_ENFORCE_CONNECT_ALLOWLIST")).toBe("1");
    expect(
      readRuntimeFlag({ CSP_ENFORCE_CONNECT_ALLOWLIST: "0" }, "CSP_ENFORCE_CONNECT_ALLOWLIST"),
    ).toBe("0");
    expect(readRuntimeFlag({}, "CSP_ENFORCE_CONNECT_ALLOWLIST")).toBe("1");
    expect(readRuntimeFlag({ CSP_REPORT_URI: "/api/csp-report" }, "CSP_REPORT_URI")).toBe(
      "/api/csp-report",
    );
  });

  it("includes active analytics, push, and Stripe origins in AUDITED_CONNECT_SOURCES and tightens media/child/permissions", () => {
    const response = secureResponse(
      new Response("<html></html>", { headers: { "content-type": "text/html" } }),
      new Request("https://jogomanager.com/"),
      createCspNonce(),
      false,
      { CSP_ENFORCE_CONNECT_ALLOWLIST: "1" },
    );
    const enforced = response.headers.get("content-security-policy")!;
    const reportOnly = response.headers.get("content-security-policy-report-only")!;
    expect(reportOnly).toContain("connect-src ");
    const connect = enforced.split("; ").find((part) => part.startsWith("connect-src "))!;
    for (const origin of [
      "https://cloudflareinsights.com",
      "https://analytics.google.com",
      "https://firebaseinstallations.googleapis.com",
      "https://fcmregistrations.googleapis.com",
      "https://m.stripe.network",
    ]) {
      expect(connect).toContain(origin);
    }
    for (const localScheme of ["blob:", "data:"]) {
      expect(connect.split(/\s+/)).toContain(localScheme);
    }
    for (const wildcard of ["https:", "wss:"]) {
      expect(connect.split(/\s+/)).not.toContain(wildcard);
    }
    const media = enforced.split("; ").find((part) => part.startsWith("media-src "))!;
    expect(media).toBe("media-src 'self' data: blob:");
    const child = enforced.split("; ").find((part) => part.startsWith("child-src "))!;
    expect(child).toContain("blob:");
    expect(child).toContain("https://checkout.stripe.com");
    expect(child).toContain("https://challenges.cloudflare.com");
    expect(response.headers.get("x-permitted-cross-domain-policies")).toBe("none");
    const permissions = response.headers.get("permissions-policy")!;
    expect(permissions).toContain("bluetooth=()");
    expect(permissions).toContain("browsing-topics=()");
    expect(permissions).toContain("display-capture=()");
    expect(permissions).toContain("hid=()");
    expect(permissions).toContain("midi=()");
    expect(permissions).toContain("serial=()");
    expect(permissions).toContain(
      'payment=(self "https://js.stripe.com" "https://checkout.stripe.com")',
    );
    expect(permissions).not.toContain("publickey-credentials");
    expect(permissions).not.toContain("clipboard-write");
    expect(permissions).not.toContain("fullscreen");
    expect(permissions).not.toContain("autoplay");
  });

  it("supports validated CSP_REPORT_URI and rejects unsafe report URIs", () => {
    for (const validUri of ["/api/csp-report", "https://reports.jogomanager.com/csp"]) {
      const response = secureResponse(
        new Response("<html></html>", { headers: { "content-type": "text/html" } }),
        new Request("https://jogomanager.com/"),
        createCspNonce(),
        false,
        { CSP_REPORT_URI: validUri },
      );
      expect(response.headers.get("reporting-endpoints")).toBe(`csp-endpoint="${validUri}"`);
      for (const header of ["content-security-policy", "content-security-policy-report-only"]) {
        const policy = response.headers.get(header)!;
        expect(policy).toContain(`report-uri ${validUri}`);
        expect(policy).toContain("report-to csp-endpoint");
      }
    }
    for (const badUri of [
      "http://insecure.example/api/csp",
      "//evil.example/api/csp",
      "/other/csp",
      "/api/../auth",
      "https://user:pass@evil.example/csp",
      "/api/csp; script-src 'unsafe-inline'",
      '/api/csp"evil',
      "/api/csp\nevil",
    ]) {
      const response = secureResponse(
        new Response("<html></html>", { headers: { "content-type": "text/html" } }),
        new Request("https://jogomanager.com/"),
        createCspNonce(),
        false,
        { CSP_REPORT_URI: badUri },
      );
      expect(response.headers.get("reporting-endpoints"), badUri).toBeNull();
      expect(response.headers.get("content-security-policy"), badUri).not.toContain("report-uri");
      expect(response.headers.get("content-security-policy"), badUri).not.toContain("report-to");
    }
  });

  it("treats application/xhtml+xml as HTML, locks down SVG/non-HTML, and never locks down JS/WASM/CSS", () => {
    const nonce = createCspNonce();
    const xhtml = secureResponse(
      new Response("<html/>", {
        status: 200,
        headers: {
          "content-type": "application/xhtml+xml; charset=utf-8",
          "x-robots-tag": "noindex, follow",
        },
      }),
      new Request("https://jogomanager.com/guia-de-scouting"),
      nonce,
    );
    expect(xhtml.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(xhtml.headers.get("content-security-policy")).toContain(`'nonce-${nonce}'`);
    expect(xhtml.headers.get("x-robots-tag")).toBeNull();
    expect(xhtml.headers.get("cdn-cache-control")).toBe("no-store");

    const svg = secureResponse(
      new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } }),
      new Request("https://jogomanager.com/crest.svg"),
    );
    expect(svg.headers.get("content-security-policy")).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
    );
    expect(svg.headers.get("x-frame-options")).toBe("DENY");

    for (const [res, url] of [
      [Response.json({ ok: true }), "https://jogomanager.com/api/health"],
      [
        new Response("<urlset/>", { headers: { "content-type": "application/xml" } }),
        "https://jogomanager.com/sitemap.xml",
      ],
      [
        new Response("ok", { headers: { "content-type": "text/plain" } }),
        "https://jogomanager.com/llms.txt",
      ],
      [
        new Response(null, { status: 301, headers: { location: "/guias" } }),
        "https://jogomanager.com/old",
      ],
      [
        new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } }),
        "https://jogomanager.com/assets/missing.js",
      ],
      [
        new Response("err", { headers: { "content-type": "text/plain" } }),
        "https://jogomanager.com/api/internal.js",
      ],
    ] as const) {
      const protectedRes = secureResponse(res, new Request(url));
      expect(protectedRes.headers.get("content-security-policy"), url).toBe(
        "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      );
      expect(protectedRes.headers.get("x-frame-options"), url).toBe("DENY");
    }

    for (const [res, url] of [
      [
        new Response("self.addEventListener('fetch',()=>{})", {
          headers: { "content-type": "application/javascript" },
        }),
        "https://jogomanager.com/sw.js",
      ],
      [
        new Response("export default 1", { headers: { "content-type": "text/javascript" } }),
        "https://jogomanager.com/assets/chunk.mjs",
      ],
      [
        new Response("wasm", { headers: { "content-type": "application/wasm" } }),
        "https://jogomanager.com/basis/csp-v1/basis_transcoder.wasm",
      ],
      [
        new Response("body{}", { headers: { "content-type": "text/css" } }),
        "https://jogomanager.com/assets/app.css",
      ],
      [new Response(null, { status: 304 }), "https://jogomanager.com/sw.js"],
      [new Response("asset"), "https://jogomanager.com/assets/main-abc12345.js"],
    ] as const) {
      const protectedRes = secureResponse(res, new Request(url));
      expect(protectedRes.headers.get("content-security-policy"), url).toBeNull();
    }
  });

  it("marks all expanded PRIVATE_PATH surfaces as no-store while keeping _serverFn/assets public", () => {
    for (const path of [
      "/api",
      "/api/health",
      "/_serverFn/action",
      "/.lovable/oauth/consent",
      "/lovable/email/auth/preview",
      "/checkout",
      "/checkout/return",
      "/auth",
      "/auth/callback",
      "/cadastro",
      "/cadastro/etapa-2",
      "/mcp",
      "/mcp/tools",
    ]) {
      const response = secureResponse(
        new Response("private", {
          headers: { "content-type": "text/plain", "cache-control": "public, max-age=3600" },
        }),
        new Request(`https://jogomanager.com${path}`),
      );
      expect(response.headers.get("cache-control"), path).toBe("no-store");
      expect(response.headers.get("cdn-cache-control"), path).toBe("no-store");
    }
    const serverAsset = secureResponse(
      new Response("export{}", { headers: { "content-type": "application/javascript" } }),
      new Request("https://jogomanager.com/_serverFn/assets/chunk-12345678.js"),
    );
    expect(serverAsset.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  });

  it("pins x-forwarded-host/proto on Cloudflare runtime, forwards Worker env, nonces error pages, and handles malformed URLs", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    deps.fetch.mockResolvedValue(
      new Response("<html></html>", { headers: { "content-type": "text/html" } }),
    );
    const cfRequest = new Request("https://jogomanager.com/sobre", {
      headers: {
        "cf-ray": "abc123-GRU",
        "x-forwarded-host": "evil.attacker.example",
        "x-forwarded-proto": "http",
      },
    });
    const ok = await server.fetch(
      cfRequest,
      { CSP_ENFORCE_CONNECT_ALLOWLIST: "1", CSP_REPORT_URI: "/api/csp-report" },
      {},
    );
    const forwarded = deps.fetch.mock.calls.at(-1)![0] as Request;
    expect(forwarded.headers.get("x-forwarded-host")).toBe("jogomanager.com");
    expect(forwarded.headers.get("x-forwarded-proto")).toBe("https");
    expect(ok.headers.get("content-security-policy")).toContain("report-uri /api/csp-report");
    expect(ok.headers.get("reporting-endpoints")).toBe('csp-endpoint="/api/csp-report"');
    expect(ok.headers.get("content-security-policy")).not.toContain(
      "connect-src 'self' blob: data: https: wss:",
    );

    deps.fetch.mockResolvedValueOnce(
      Response.json({ unhandled: true, message: "HTTPError" }, { status: 500 }),
    );
    const swallowed = await server.fetch(new Request("https://jogomanager.com/dashboard"), {}, {});
    const swallowedHtml = await swallowed.text();
    const swallowedNonce = swallowed.headers
      .get("content-security-policy")!
      .match(/'nonce-([^']+)'/)?.[1];
    expect(swallowedHtml).toContain(`<style nonce="${swallowedNonce}">`);

    const malformed = {
      url: "http://[malformed",
      method: "GET",
      headers: new Headers(),
    } as unknown as Request;
    const errorRes = await server.fetch(malformed, {}, {});
    expect(errorRes.status).toBe(500);
    expect(errorRes.headers.get("cache-control")).toBe("no-store");
    expect(errorRes.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(errorRes.headers.get("x-content-type-options")).toBe("nosniff");
    expect(errorRes.headers.get("content-security-policy")).toContain("object-src 'none'");

    const validNonce = createCspNonce();
    expect(renderErrorPage(validNonce)).toContain(`<style nonce="${validNonce}">`);
    expect(renderErrorPage('bad" onclick="alert(1)')).toContain("<style>");
  });

  it("compares shared secrets in constant time and enforces strict Bearer header format", async () => {
    expect(await constantTimeSecretMatch("super-secret-value", "super-secret-value")).toBe(true);
    expect(await constantTimeSecretMatch("super-secret-value", "super-secret-other")).toBe(false);
    expect(await constantTimeSecretMatch("short", "much-longer-secret")).toBe(false);
    expect(await constantTimeSecretMatch("", "secret")).toBe(false);
    expect(await constantTimeSecretMatch(null, "secret")).toBe(false);

    expect(extractBearerToken("Bearer token-123")).toBe("token-123");
    expect(extractBearerToken("token-123")).toBeNull();
    expect(extractBearerToken("bearer token-123")).toBeNull();
    expect(extractBearerToken("Bearer  token-123")).toBeNull();
    expect(extractBearerToken("Bearer a,b")).toBeNull();
  });

  it("enforces constant-time Bearer and secret authentication on preview and sync routes", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "fixture-lovable-key");
    vi.stubEnv("FOOTBALL_SYNC_SECRET", "fixture-sync-secret");

    const { Route: AuthPreviewRoute } = await import("../routes/lovable/email/auth/preview");
    const { Route: TxPreviewRoute } = await import("../routes/lovable/email/transactional/preview");
    const { Route: SyncRoute } = await import("../routes/api/public/sync-football");

    const authPost = (
      AuthPreviewRoute.options.server?.handlers as {
        POST: (args: { request: Request }) => Promise<Response>;
      }
    ).POST;
    const txPost = (
      TxPreviewRoute.options.server?.handlers as {
        POST: (args: { request: Request }) => Promise<Response>;
      }
    ).POST;
    const syncPost = (
      SyncRoute.options.server?.handlers as {
        POST: (args: { request: Request }) => Promise<Response>;
      }
    ).POST;

    expect(
      (
        await txPost({
          request: new Request("https://jogomanager.com/lovable/email/transactional/preview", {
            method: "POST",
            headers: { Authorization: "fixture-lovable-key" },
          }),
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await authPost({
          request: new Request("https://jogomanager.com/lovable/email/auth/preview", {
            method: "POST",
            headers: { Authorization: "Bearer wrong" },
          }),
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await syncPost({
          request: new Request("https://jogomanager.com/api/public/sync-football", {
            method: "POST",
            headers: { "x-sync-secret": "wrong" },
          }),
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await authPost({
          request: new Request("https://jogomanager.com/lovable/email/auth/preview", {
            method: "POST",
            headers: { Authorization: "Bearer fixture-lovable-key" },
            body: "{",
          }),
        })
      ).status,
    ).toBe(400);
  });

  it("renders a generic OAuth error without reflecting raw error messages, rejects unsafe OAuth redirects, and validates GA4 IDs", async () => {
    const { Route: ConsentRoute } = await import("../routes/[.]lovable.oauth.consent");
    const ErrorView = ConsentRoute.options.errorComponent as (props: {
      error: Error;
    }) => React.ReactElement;
    const markup = renderToStaticMarkup(
      createElement(ErrorView, { error: new Error("INTERNAL_SECRET_TOKEN_LEAK") }),
    );
    expect(markup).not.toContain("INTERNAL_SECRET_TOKEN_LEAK");
    expect(markup).toContain("Não foi possível concluir a autorização");

    const getAuthorizationDetails = vi.fn();
    vi.doMock("@/integrations/supabase/client", () => ({
      supabase: { auth: { oauth: { getAuthorizationDetails } } },
    }));
    vi.resetModules();
    const { Route: MockedConsentRoute } = await import("../routes/[.]lovable.oauth.consent");
    const loader = MockedConsentRoute.options.loader as unknown as (ctx: {
      location: { search: string };
    }) => Promise<unknown>;

    for (const unsafeUrl of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "http://evil.example/cb",
      "https://user:pass@jogomanager.com/cb",
    ]) {
      getAuthorizationDetails.mockResolvedValueOnce({
        data: { redirect_url: unsafeUrl },
        error: null,
      });
      await expect(loader({ location: { search: "?authorization_id=auth-1" } })).rejects.toThrow(
        "Invalid OAuth redirect URI",
      );
    }

    for (const safeUrl of [
      "https://jogomanager.com/cb",
      "http://localhost:3000/cb",
      "http://127.0.0.1:8080/cb",
      "http://[::1]:8080/cb",
    ]) {
      getAuthorizationDetails.mockResolvedValueOnce({
        data: { redirect_url: safeUrl },
        error: null,
      });
      await expect(loader({ location: { search: "?authorization_id=auth-1" } })).rejects.toEqual(
        expect.objectContaining({ options: expect.objectContaining({ href: safeUrl }) }),
      );
    }
    vi.doUnmock("@/integrations/supabase/client");

    const appended: Array<{ src?: string }> = [];
    vi.stubGlobal("window", {
      location: { origin: "https://jogomanager.com" },
      localStorage: {
        getItem: () =>
          JSON.stringify({
            analytics: true,
            telemetry: false,
            decidedAt: "2026-11-27T00:00:00.000Z",
          }),
      },
      dataLayer: [],
    });
    vi.stubGlobal("document", {
      createElement: () => ({}),
      head: { appendChild: (el: { src?: string }) => appended.push(el) },
    });
    vi.stubEnv("VITE_LOVABLE_CONNECTOR_GOOGLE_ANALYTICS_API_KEY", "G-BAD&onload=alert(1)");
    vi.resetModules();
    const { initAnalytics: initInvalidAnalytics } = await import("./analytics");
    await initInvalidAnalytics();
    expect(appended).toHaveLength(0);

    vi.stubEnv("VITE_LOVABLE_CONNECTOR_GOOGLE_ANALYTICS_API_KEY", "G-TEST12345");
    vi.resetModules();
    const { initAnalytics: initValidAnalytics } = await import("./analytics");
    await initValidAnalytics();
    expect(appended).toHaveLength(1);
    expect(appended[0]?.src).toBe("https://www.googletagmanager.com/gtag/js?id=G-TEST12345");
  });
});
