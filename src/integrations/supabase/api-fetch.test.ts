import { afterEach, describe, expect, it, vi } from "vitest";
import { createSupabaseFetch } from "./api-fetch";

afterEach(() => vi.unstubAllGlobals());

describe("Supabase server request headers", () => {
  it.each([
    {
      key: "sb_secret_fixture",
      authorization: "Bearer sb_secret_fixture",
      expectedAuthorization: null,
    },
    {
      key: "sb_secret_fixture",
      authorization: "Bearer user-jwt-fixture",
      expectedAuthorization: "Bearer user-jwt-fixture",
    },
    {
      key: "legacy-service-role-fixture",
      authorization: "Bearer legacy-service-role-fixture",
      expectedAuthorization: "Bearer legacy-service-role-fixture",
    },
  ])("preserves authorization appropriate to the selected credential", async (scenario) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetcher);

    await createSupabaseFetch(scenario.key)("https://fixture.supabase.invalid/rest/v1/example", {
      headers: { Authorization: scenario.authorization },
    });

    const headers = new Headers(fetcher.mock.calls[0]?.[1]?.headers);
    expect(headers.get("apikey")).toBe(scenario.key);
    expect(headers.get("Authorization")).toBe(scenario.expectedAuthorization);
  });
});
