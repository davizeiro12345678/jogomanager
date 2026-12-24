import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  request: undefined as Request | undefined,
  workerEnv: {} as Record<string, unknown>,
  createClientCalls: [] as Array<{ url: string; key: string }>,
  claimsResult: { data: { claims: { sub: "user-123" } }, error: null },
}));

vi.mock("cloudflare:workers", () => ({
  get env() {
    return state.workerEnv;
  },
}));

vi.mock("@tanstack/react-start/server", () => ({
  getRequest: () => state.request,
}));

vi.mock("@tanstack/react-start", () => ({
  createMiddleware: () => ({
    server: (handler: (args: { next: (opts: unknown) => unknown }) => unknown) => handler,
  }),
  createServerFn: () => {
    let validate = (input: unknown) => input;
    const builder = {
      middleware: () => builder,
      validator: (next: typeof validate) => {
        validate = next;
        return builder;
      },
      handler:
        (
          handle: (args: {
            data: unknown;
            context: { userId: string; supabase: object };
          }) => unknown,
        ) =>
        (args?: { data?: unknown }) =>
          handle({
            data: validate(args?.data),
            context: { userId: "11111111-1111-4111-8111-111111111111", supabase: {} },
          }),
    };
    return builder;
  },
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: (url: string, key: string) => {
    state.createClientCalls.push({ url, key });
    return {
      auth: {
        getClaims: async () => state.claimsResult,
      },
    };
  },
}));

vi.mock("@/lib/mfa-session.server", () => ({
  requireVerifiedMfaSession: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/ai-budget.server", () => ({
  reserveAiBudget: async () => true,
}));

beforeEach(() => {
  state.request = undefined;
  for (const key of Object.keys(state.workerEnv)) {
    delete state.workerEnv[key];
  }
  state.createClientCalls = [];
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cloudflare-env.server resolution", () => {
  it("prioritizes per-request Cloudflare bindings > native Worker bindings > process.env", async () => {
    const { resolveServerEnvValue, resolveServerEnvironmentRecord } =
      await import("./cloudflare-env.server");

    const request = new Request("https://jogomanager.com/api/health");
    Object.defineProperty(request, "runtime", {
      value: {
        name: "cloudflare",
        cloudflare: {
          env: {
            ONLY_REQUEST: "req-val",
            SHARED_KEY: "from-request",
          },
        },
      },
    });

    expect(
      resolveServerEnvValue("SHARED_KEY", {
        request,
        workerBindings: { SHARED_KEY: "from-worker", ONLY_WORKER: "worker-val" },
        nodeEnv: { SHARED_KEY: "from-node", ONLY_NODE: "node-val" },
      }),
    ).toBe("from-request");

    expect(
      resolveServerEnvValue("ONLY_WORKER", {
        request,
        workerBindings: { ONLY_WORKER: "worker-val" },
        nodeEnv: { ONLY_WORKER: "node-val" },
      }),
    ).toBe("worker-val");

    expect(
      resolveServerEnvValue("ONLY_NODE", {
        request,
        workerBindings: {},
        nodeEnv: { ONLY_NODE: "node-val" },
      }),
    ).toBe("node-val");

    expect(
      resolveServerEnvironmentRecord({
        request,
        workerBindings: { SHARED_KEY: "from-worker", ONLY_WORKER: "worker-val" },
        nodeEnv: { SHARED_KEY: "from-node", ONLY_NODE: "node-val" },
      }),
    ).toEqual({
      ONLY_NODE: "node-val",
      ONLY_WORKER: "worker-val",
      ONLY_REQUEST: "req-val",
      SHARED_KEY: "from-request",
    });
  });

  it("ignores non-cloudflare runtime attachments and never mixes Supabase project keys", async () => {
    const { requestCloudflareBindings, getSupabaseServerEnv } =
      await import("./cloudflare-env.server");

    const nonCloudflare = new Request("https://jogomanager.com/");
    Object.defineProperty(nonCloudflare, "runtime", {
      value: { name: "node", cloudflare: { env: { SUPABASE_URL: "https://spoofed.supabase.co" } } },
    });
    expect(requestCloudflareBindings(nonCloudflare)).toBeUndefined();

    vi.stubEnv("SUPABASE_URL", "https://stale-project.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "stale-secret");

    const cfRequest = new Request("https://jogomanager.com/");
    Object.defineProperty(cfRequest, "runtime", {
      value: {
        name: "cloudflare",
        cloudflare: {
          env: {
            SUPABASE_URL: "https://active-project.supabase.co",
            SUPABASE_PUBLISHABLE_KEY: "sb_publishable_active",
          },
        },
      },
    });

    const selected = getSupabaseServerEnv(cfRequest);
    expect(selected["SUPABASE_URL"]).toBe("https://active-project.supabase.co");
    expect(selected["SUPABASE_PUBLISHABLE_KEY"]).toBe("sb_publishable_active");
    expect(selected["SUPABASE_SERVICE_ROLE_KEY"]).toBeUndefined();
  });

  it("resolves Supabase auth-middleware credentials from request Cloudflare bindings without process.env", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "");

    const req = new Request("https://jogomanager.com/_serverFn/test", {
      headers: { authorization: "Bearer header.payload.signature" },
    });
    Object.defineProperty(req, "runtime", {
      value: {
        name: "cloudflare",
        cloudflare: {
          env: {
            SUPABASE_URL: "https://worker-auth.supabase.co",
            SUPABASE_PUBLISHABLE_KEY: "sb_publishable_worker_key",
          },
        },
      },
    });
    state.request = req;

    const { requireSupabaseAuth } = await import("@/integrations/supabase/auth-middleware");
    const next = vi.fn().mockResolvedValue("ok");
    const runMiddleware = requireSupabaseAuth as unknown as (args: {
      next: typeof next;
    }) => Promise<unknown>;

    await expect(runMiddleware({ next })).resolves.toBe("ok");
    expect(state.createClientCalls).toEqual([
      { url: "https://worker-auth.supabase.co", key: "sb_publishable_worker_key" },
    ]);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("resolves Worker bindings in *.functions.ts modules when process.env lacks or differs on secrets/flags", async () => {
    vi.stubEnv("MATCHMAKING_QUEUE_ENABLED", "true");
    vi.stubEnv("MATCHMAKING_REGION", "sa");
    vi.stubEnv("MODERATION_REVIEW_ENABLED", "true");
    vi.stubEnv("MATCH_AUTHORITY_ENABLED", "true");
    vi.stubEnv("MATCH_TICKET_SIGNING_SECRET", "stale-node-secret");
    vi.stubEnv("FIREBASE_WEB_API_KEY", "");
    vi.stubEnv("FIREBASE_PROJECT_ID", "");
    vi.stubEnv("FIREBASE_WEB_APP_ID", "");
    vi.stubEnv("FIREBASE_WEB_PUSH_VAPID_PUBLIC_KEY", "");
    vi.stubEnv("FIREBASE_AUTH_DOMAIN", "");
    vi.stubEnv("ELEVENLABS_API_KEY", "");

    Object.assign(state.workerEnv, {
      FIREBASE_WEB_API_KEY: "fb-worker-api-key",
      FIREBASE_PROJECT_ID: "fb-worker-proj",
      FIREBASE_WEB_APP_ID: "1:123:web:abc",
      FIREBASE_WEB_PUSH_VAPID_PUBLIC_KEY: "vapid-worker-pub",
      FIREBASE_AUTH_DOMAIN: "fb-worker.firebaseapp.com",
      MATCH_AUTHORITY_ENABLED: "false",
      MATCHMAKING_QUEUE_ENABLED: "false",
      MODERATION_REVIEW_ENABLED: "false",
      ELEVENLABS_API_KEY: "eleven-worker-key",
    });

    const { getFirebaseWebConfig } = await import("./firebase-config.functions");
    const fbConfig = await (
      getFirebaseWebConfig as unknown as () => Promise<Record<string, string>>
    )();
    expect(fbConfig).toMatchObject({
      apiKey: "fb-worker-api-key",
      projectId: "fb-worker-proj",
      appId: "1:123:web:abc",
      vapidPublicKey: "vapid-worker-pub",
      authDomain: "fb-worker.firebaseapp.com",
    });

    const { getMatchmakingQueueStatus } = await import("./matchmaking.functions");
    expect(
      await (getMatchmakingQueueStatus as unknown as (args: { data: object }) => Promise<unknown>)({
        data: {},
      }),
    ).toEqual({ status: "disabled" });

    const { listOpenModerationCases } = await import("./moderation-review.functions");
    expect(
      await (
        listOpenModerationCases as unknown as (args: {
          data: { limit: number };
        }) => Promise<unknown>
      )({ data: { limit: 10 } }),
    ).toEqual({ ok: false, reason: "unavailable" });

    const { getMatchSeatTicket } = await import("./multiplayer-tickets.functions");
    expect(
      await (
        getMatchSeatTicket as unknown as (args: { data: { roomId: string } }) => Promise<unknown>
      )({ data: { roomId: "11111111-1111-4111-8111-111111111111" } }),
    ).toEqual({ ok: false, reason: "unavailable" });

    const fetchMock = vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2])));
    vi.stubGlobal("fetch", fetchMock);
    const { narrateEvent } = await import("./tts.functions");
    const ttsResult = await (
      narrateEvent as unknown as (args: {
        data: { lang: "pt"; event: "goal"; team: string };
      }) => Promise<unknown>
    )({ data: { lang: "pt", event: "goal", team: "Clube" } });
    expect(ttsResult).toEqual({ ok: true, audio: "AQI=" });
    expect(fetchMock.mock.calls[0]?.[1]?.redirect).toBe("manual");
  });
});
