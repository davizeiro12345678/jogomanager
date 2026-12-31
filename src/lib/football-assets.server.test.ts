import { afterEach, describe, expect, it, vi } from "vitest";

const { footballPublicEnvironmentMock, publicClientMock, readPublicPagesMock } = vi.hoisted(() => ({
  footballPublicEnvironmentMock: vi.fn(),
  publicClientMock: vi.fn(),
  readPublicPagesMock: vi.fn(),
}));

vi.mock("./football-public-env.server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./football-public-env.server")>();
  return {
    ...actual,
    footballPublicEnvironment: footballPublicEnvironmentMock,
  };
});

vi.mock("./football-public-db.server", () => ({
  publicClient: publicClientMock,
  readPublicPages: readPublicPagesMock,
}));

describe("readOfficialAssets", () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  it("returns empty crests and kits without throwing when public Supabase env is unconfigured", async () => {
    footballPublicEnvironmentMock.mockReturnValue({
      SUPABASE_URL: undefined,
      SUPABASE_PUBLISHABLE_KEY: undefined,
    });

    const { readOfficialAssets } = await import("./football-assets.server");
    const result = await readOfficialAssets();

    expect(result).toEqual({ crests: {}, kits: {} });
    expect(publicClientMock).not.toHaveBeenCalled();
    expect(readPublicPagesMock).not.toHaveBeenCalled();
  });

  it("still throws on upstream RPC/query failure when public Supabase env is configured", async () => {
    footballPublicEnvironmentMock.mockReturnValue({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    });
    publicClientMock.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: "500", message: "upstream" } }),
      from: vi.fn(),
    });

    const { readOfficialAssets } = await import("./football-assets.server");

    await expect(readOfficialAssets()).rejects.toThrow(
      "Não foi possível carregar os dados completos de futebol.",
    );
    expect(publicClientMock).toHaveBeenCalledTimes(1);
  });

  it("loads crests and kits from RPC when public Supabase env is configured", async () => {
    footballPublicEnvironmentMock.mockReturnValue({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    });
    publicClientMock.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: {
          crests: { "club-1": "https://cdn.example/crest.png" },
          kits: { "club-1": "https://cdn.example/kit.png" },
        },
        error: null,
      }),
      from: vi.fn(),
    });

    const { readOfficialAssets } = await import("./football-assets.server");
    const result = await readOfficialAssets();

    expect(result).toEqual({
      crests: { "club-1": "https://cdn.example/crest.png" },
      kits: { "club-1": "https://cdn.example/kit.png" },
    });
  });

  it("falls back to paginated queries on PGRST202 when public Supabase env is configured", async () => {
    footballPublicEnvironmentMock.mockReturnValue({
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    });
    publicClientMock.mockReturnValue({
      rpc: vi.fn().mockResolvedValue({ data: null, error: { code: "PGRST202" } }),
      from: vi.fn(),
    });
    readPublicPagesMock.mockImplementation(async () => [
      {
        id: "row-1",
        club_id: "row-1",
        crest_url: "https://cdn.example/crest.png",
        image_url: "https://cdn.example/kit.png",
      },
    ]);

    const { readOfficialAssets } = await import("./football-assets.server");
    const result = await readOfficialAssets();

    expect(result).toEqual({
      crests: { "row-1": "https://cdn.example/crest.png" },
      kits: { "row-1": "https://cdn.example/kit.png" },
    });
  });
});
