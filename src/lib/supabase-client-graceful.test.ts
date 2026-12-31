import { afterEach, describe, expect, it, vi } from "vitest";

const capturedQueries: Array<{
  queryKey: unknown[];
  enabled?: boolean;
  queryFn: () => Promise<unknown>;
}> = [];

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: {
    queryKey: unknown[];
    enabled?: boolean;
    queryFn: () => Promise<unknown>;
  }) => {
    capturedQueries.push(options);
    return { data: undefined, isLoading: false, error: null };
  },
}));

vi.mock("@/hooks/useAuthUserId", () => ({
  useAuthUserId: () => "user-123",
}));

vi.mock("@/lib/stripe", () => ({
  getStripeEnvironment: () => "test",
}));

vi.mock("@/integrations/supabase/client", () => {
  const errorProxy = new Proxy(
    {},
    {
      get() {
        console.error("[Supabase] Missing Supabase environment variable(s)");
        throw new Error("Configuração de conta indisponível no momento.");
      },
    },
  );
  return {
    getConfiguredSupabaseClient: () => null,
    supabase: errorProxy,
  };
});

describe("graceful degradation when Supabase client is unconfigured", () => {
  const originalWindow = globalThis.window;
  const originalLocalStorage = globalThis.localStorage;

  afterEach(() => {
    capturedQueries.length = 0;
    vi.restoreAllMocks();
    vi.useRealTimers();
    if (originalWindow === undefined) {
      Reflect.deleteProperty(globalThis, "window");
    } else {
      Object.defineProperty(globalThis, "window", { value: originalWindow, configurable: true });
    }
    if (originalLocalStorage === undefined) {
      Reflect.deleteProperty(globalThis, "localStorage");
    } else {
      Object.defineProperty(globalThis, "localStorage", {
        value: originalLocalStorage,
        configurable: true,
      });
    }
  });

  it("loadDbCatalog exits cleanly with zero console errors when Supabase is unconfigured", async () => {
    vi.useFakeTimers();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    Object.defineProperty(globalThis, "window", {
      value: { dispatchEvent: vi.fn() },
      configurable: true,
    });
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: vi.fn(() => null), setItem: vi.fn() },
      configurable: true,
    });

    const { loadDbCatalog } = await import("./db-catalog");
    const promise = loadDbCatalog();
    await vi.runAllTimersAsync();
    await promise;

    expect(errorSpy).not.toHaveBeenCalled();
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it("public and wallet/subscription hooks resolve cleanly without touching throwing proxy", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const { useStoreCatalog } = await import("@/hooks/useStoreCatalog");
    const { useClubHeritage } = await import("@/hooks/useClubHeritage");
    const { useStoredServices } = await import("@/hooks/useStoredServices");
    const { useSubscription } = await import("@/hooks/useSubscription");

    useStoreCatalog();
    useClubHeritage("flamengo");
    useStoredServices("user-123");
    useSubscription();

    expect(capturedQueries).toHaveLength(4);
    await expect(capturedQueries[0]!.queryFn()).resolves.toEqual([]);
    await expect(capturedQueries[1]!.queryFn()).resolves.toEqual({
      description: null,
      founded: null,
      city: null,
      source: null,
      updatedAt: null,
      stadium: null,
      honours: [],
    });
    await expect(capturedQueries[2]!.queryFn()).resolves.toEqual({
      injuryTreatments: 0,
      opponentReports: 0,
    });
    await expect(capturedQueries[3]!.queryFn()).resolves.toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
