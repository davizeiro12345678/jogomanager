import { describe, expect, it, vi } from "vitest";
import { selectSupabaseRuntimeEnvironment } from "@/integrations/supabase/runtime-environment.server";
import { checkBackendHealth, requestCloudflareBindings } from "./backend-health.server";

const env = {
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "public-test-key",
  SUPABASE_SERVICE_ROLE_KEY: "private-test-key",
};
describe("backend readiness", () => {
  it("is degraded without configuration and does not make requests", async () => {
    const fetcher = vi.fn();
    expect((await checkBackendHealth({}, fetcher)).status).toBe("degraded");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("distinguishes missing configuration from a failed Supabase Auth request without leaking keys", async () => {
    const missing = await checkBackendHealth({}, vi.fn());
    expect(missing.failureStage).toBe("missing_configuration");
    const rejected = await checkBackendHealth(
      env,
      vi.fn().mockResolvedValue(Response.json({ message: "Forbidden" }, { status: 403 })),
    );
    expect(rejected.failureStage).toBe("auth_upstream_http_error");
    const network = await checkBackendHealth(
      env,
      vi.fn().mockRejectedValue(new Error("private-token")),
    );
    expect(network.failureStage).toBe("auth_transport_error");
    expect(JSON.stringify(network)).not.toContain("private-token");
  });

  it("requires both reachable auth and server credentials", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ external: { email: true } }))
      .mockResolvedValueOnce(Response.json({ users: [] }))
      .mockResolvedValueOnce(Response.json([{ id: "competition" }]))
      .mockResolvedValueOnce(Response.json({ external: { email: true } }));
    expect((await checkBackendHealth(env, fetcher)).status).toBe("ready");
    expect(
      (await checkBackendHealth({ ...env, SUPABASE_SERVICE_ROLE_KEY: "" }, fetcher)).status,
    ).toBe("degraded");
    const request = fetcher.mock.calls[0]![1];
    expect(request.headers.apikey).toBe(env.SUPABASE_PUBLISHABLE_KEY);
    expect(JSON.stringify(request)).not.toContain(env.SUPABASE_SERVICE_ROLE_KEY);
  });
  it("rejects a wrong private key even when public authentication is available", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ external: { email: true } }))
      .mockResolvedValueOnce(Response.json({ message: "Invalid API key" }, { status: 401 }));
    const result = await checkBackendHealth(env, fetcher);
    expect(result.status).toBe("degraded");
    expect(result.checks).toEqual({ auth: true, serverCredentials: false, database: false });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it.each([429, 500, 503, 302])(
    "does not misclassify admin upstream status %i as invalid credentials",
    async (status) => {
      const fetcher = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ external: { email: true } }))
        .mockResolvedValueOnce(new Response(null, { status }));
      const result = await checkBackendHealth(env, fetcher);
      expect(result.failureStage).toBe("admin_upstream_http_error");
      expect(result.status).toBe("degraded");
      expect(fetcher).toHaveBeenCalledTimes(2);
    },
  );
  it.each([
    "http://project.supabase.co",
    "https://user:password@project.supabase.co",
    "https://project.supabase.co/path",
    "https://project.supabase.co/?unexpected=1",
    "https://project.supabase.co/#fragment",
  ])("does not transmit credentials to invalid backend origin %s", async (url) => {
    const fetcher = vi.fn();
    const result = await checkBackendHealth({ ...env, SUPABASE_URL: url }, fetcher);
    expect(result.failureStage).toBe("invalid_backend_url");
    expect(result.status).toBe("degraded");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each(["https://project.supabase.co/", "http://127.0.0.1:54321"])(
    "normalizes a valid backend origin %s",
    async (url) => {
      const fetcher = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ external: {} }))
        .mockResolvedValueOnce(Response.json({ users: [] }))
        .mockResolvedValueOnce(Response.json([]));
      const result = await checkBackendHealth({ ...env, SUPABASE_URL: url }, fetcher);
      expect(result.status).toBe("ready");
      expect(fetcher.mock.calls[0]![0]).toBe(new URL(url).origin + "/auth/v1/settings");
    },
  );
  it("requires the migrated database and does not disclose admin account data", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ external: { email: true } }))
      .mockResolvedValueOnce(Response.json({ users: [{ email: "private@example.test" }] }))
      .mockResolvedValueOnce(Response.json({ message: "missing table" }, { status: 404 }));
    const result = await checkBackendHealth(env, fetcher);
    expect(result.status).toBe("degraded");
    expect(result.checks.serverCredentials).toBe(true);
    expect(result.checks.database).toBe(false);
    expect(JSON.stringify(result)).not.toMatch(/private|email|missing table/);
    expect(fetcher.mock.calls[1]![1].headers).toEqual({ apikey: env.SUPABASE_SERVICE_ROLE_KEY });
  });
  it("supports legacy service-role JWTs in the server probe", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ external: { email: true } }))
      .mockResolvedValueOnce(Response.json({ users: [] }))
      .mockResolvedValueOnce(Response.json([]));
    const legacyKey = "eyJlegacy-service-role";
    expect(
      (await checkBackendHealth({ ...env, SUPABASE_SERVICE_ROLE_KEY: legacyKey }, fetcher)).status,
    ).toBe("ready");
    expect(fetcher.mock.calls[1]![1].headers.Authorization).toBe(`Bearer ${legacyKey}`);
  });
  it("never follows redirects on any credential-bearing health request", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ external: { email: true } }))
      .mockResolvedValueOnce(Response.json({ users: [] }))
      .mockResolvedValueOnce(Response.json([]));
    expect((await checkBackendHealth(env, fetcher)).status).toBe("ready");
    expect(fetcher).toHaveBeenCalledTimes(3);
    for (const [, request] of fetcher.mock.calls) {
      // Workerd rejects "error" outright, so "manual" is the only mode that both
      // survives the runtime and keeps credentials off a redirect target.
      expect(request.redirect).toBe("manual");
    }
  });

  it("survives the Workers runtime redirect contract instead of failing the probe", async () => {
    // Mirrors workerd: anything but follow/manual throws before dispatch.
    const workerdFetch = vi.fn<typeof fetch>(async (_input, init) => {
      const mode = init?.redirect;
      if (mode !== undefined && mode !== "follow" && mode !== "manual")
        throw new TypeError(
          'Invalid redirect value, must be one of "follow" or "manual" ("error" won\'t be implemented)',
        );
      return Response.json({ external: { email: true } });
    });
    const result = await checkBackendHealth(env, workerdFetch);
    expect(result.checks.auth).toBe(true);
    expect(result.failureStage).not.toBe("auth_transport_error");
  });

  it("classifies an upstream redirect hop as an unhealthy stage", async () => {
    const redirecting = vi.fn(async () => new Response(null, { status: 302 }));
    const result = await checkBackendHealth(env, redirecting);
    expect(result.status).toBe("degraded");
    expect(result.failureStage).toBe("auth_upstream_http_error");
    expect(result.checks.auth).toBe(false);
  });

  it("does not treat an HTML error page as healthy", async () => {
    expect(
      (await checkBackendHealth(env, vi.fn().mockResolvedValue(new Response("<html>error</html>"))))
        .status,
    ).toBe("degraded");
  });
  it("does not return private values when the upstream fails", async () => {
    const result = await checkBackendHealth(env, vi.fn().mockRejectedValue(new Error("secret")));
    expect(result.checks.auth).toBe(false);
    expect(JSON.stringify(result)).not.toContain("private-test-key");
  });
});

describe("request-scoped Cloudflare health bindings", () => {
  it("reads only adapter-attached Worker context", () => {
    const request = new Request("https://jogomanager.com/api/health");
    const env = { SUPABASE_URL: "https://staging.supabase.co" };
    Object.defineProperty(request, "runtime", {
      value: { name: "cloudflare", cloudflare: { env } },
    });
    expect(requestCloudflareBindings(request)).toBe(env);
    expect(selectSupabaseRuntimeEnvironment({}, requestCloudflareBindings(request))).toEqual(env);
  });

  it("accepts adapter-attached Cloudflare env when Nitro omits runtime.name", () => {
    const request = new Request("https://jogomanager.com/api/health");
    const binding = { SUPABASE_URL: "https://project.supabase.co" };
    Object.defineProperty(request, "runtime", {
      value: { cloudflare: { env: binding } },
    });
    expect(requestCloudflareBindings(request)).toBe(binding);
  });

  it("does not trust headers or non-Cloudflare runtime state", () => {
    const request = new Request("https://jogomanager.com/api/health", {
      headers: { "x-worker-env": "forged", authorization: "Bearer fixture" },
    });
    expect(requestCloudflareBindings(request)).toBeUndefined();
    Object.defineProperty(request, "runtime", {
      value: {
        name: "external",
        cloudflare: { env: { SUPABASE_SERVICE_ROLE_KEY: "forged" } },
      },
    });
    expect(requestCloudflareBindings(request)).toBeUndefined();
  });
});

describe("backend health runtime environment", () => {
  it("reads native Worker bindings when process.env lacks the backend keys", () => {
    const selected = selectSupabaseRuntimeEnvironment(
      {},
      {
        SUPABASE_URL: "https://isolated.supabase.co",
        SUPABASE_PUBLISHABLE_KEY: "publishable-from-binding",
        SUPABASE_SERVICE_ROLE_KEY: "server-secret-from-binding",
        UNRELATED_PRIVATE_SECRET: "must-not-be-imported",
      },
    );
    expect(selected).toEqual({
      SUPABASE_URL: "https://isolated.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "publishable-from-binding",
      SUPABASE_SERVICE_ROLE_KEY: "server-secret-from-binding",
    });
  });

  it("preserves the Node preview fallback for absent or invalid bindings", () => {
    const nodeEnvironment = {
      SUPABASE_URL: "https://node-preview.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "node-public",
      SUPABASE_SERVICE_ROLE_KEY: "node-secret",
    };
    expect(selectSupabaseRuntimeEnvironment(nodeEnvironment)).toBe(nodeEnvironment);
    expect(
      selectSupabaseRuntimeEnvironment(nodeEnvironment, {
        SUPABASE_URL: "",
        SUPABASE_PUBLISHABLE_KEY: null,
        SUPABASE_SERVICE_ROLE_KEY: 42,
      }),
    ).toEqual(nodeEnvironment);
  });

  it("prefers Worker over stale Node process.env only for explicit health keys", () => {
    const selected = selectSupabaseRuntimeEnvironment(
      { SUPABASE_URL: "https://wrong.supabase.co", OTHER: "unmodified" },
      { SUPABASE_URL: "https://correct.supabase.co", OTHER: "do-not-overwrite" },
    );
    expect(selected["SUPABASE_URL"]).toBe("https://correct.supabase.co");
    expect(selected["OTHER"]).toBe("unmodified");
  });
});

describe("backend health credential isolation", () => {
  const production = {
    SUPABASE_URL: "https://production.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "production-public",
    SUPABASE_SERVICE_ROLE_KEY: "production-private",
    OTHER: "preserved",
  };

  it("never inherits private credentials across Supabase projects", async () => {
    const selected = selectSupabaseRuntimeEnvironment(production, {
      SUPABASE_URL: "https://staging.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "staging-public",
    });
    expect(selected["SUPABASE_SERVICE_ROLE_KEY"]).toBeUndefined();
    expect(selected["OTHER"]).toBe("preserved");
    const fetcher = vi.fn().mockResolvedValue(Response.json({ external: {} }));
    const result = await checkBackendHealth(selected, fetcher);
    expect(result.failureStage).toBe("missing_service_role_key");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(fetcher.mock.calls)).not.toContain("production-private");
  });

  it("does not inherit a public key across Supabase projects", () => {
    expect(
      selectSupabaseRuntimeEnvironment(production, {
        SUPABASE_URL: "https://staging.supabase.co",
      }),
    ).toEqual({ SUPABASE_URL: "https://staging.supabase.co", OTHER: "preserved" });
  });

  it("rejects orphan Worker credentials without an explicit Worker URL", async () => {
    const selected = selectSupabaseRuntimeEnvironment(production, {
      SUPABASE_SERVICE_ROLE_KEY: "unknown-project-private",
    });
    expect(selected).toEqual({ OTHER: "preserved" });
    const fetcher = vi.fn();
    expect((await checkBackendHealth(selected, fetcher)).failureStage).toBe(
      "missing_configuration",
    );
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("keeps Node fallback when the Worker explicitly identifies the same project", () => {
    expect(
      selectSupabaseRuntimeEnvironment(production, {
        SUPABASE_URL: production.SUPABASE_URL,
        SUPABASE_PUBLISHABLE_KEY: "replacement-public",
      }),
    ).toEqual({ ...production, SUPABASE_PUBLISHABLE_KEY: "replacement-public" });
  });
});
