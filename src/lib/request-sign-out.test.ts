import { beforeEach, describe, expect, it, vi } from "vitest";

const signOutAndCleanDevice = vi.hoisted(() => vi.fn());

beforeEach(() => {
  vi.resetModules();
  signOutAndCleanDevice.mockReset();
  vi.doMock("@/lib/logout", () => ({ signOutAndCleanDevice }));
});

describe("requestSignOut", () => {
  it("reports a completed sign-out without an error", async () => {
    signOutAndCleanDevice.mockResolvedValue({ error: null });
    const { requestSignOut } = await import("./request-sign-out");
    expect(await requestSignOut()).toEqual({ error: null });
  });

  it("keeps the explanation given by the sign-out itself", async () => {
    const error = new Error("Não foi possível revogar o token local neste dispositivo.");
    signOutAndCleanDevice.mockResolvedValue({ error, reason: "push_revocation_failed" });
    const { requestSignOut } = await import("./request-sign-out");
    expect(await requestSignOut()).toEqual({ error });
  });

  it("turns a rejected sign-out into a message instead of an unhandled rejection", async () => {
    signOutAndCleanDevice.mockRejectedValue(new TypeError("Failed to fetch"));
    const { requestSignOut } = await import("./request-sign-out");
    expect((await requestSignOut()).error?.message).toContain("tente novamente");
  });

  it("explains a logout module that could not be downloaded", async () => {
    vi.doMock("@/lib/logout", () => {
      throw new TypeError("Failed to fetch dynamically imported module");
    });
    const { requestSignOut } = await import("./request-sign-out");
    expect((await requestSignOut()).error?.message).toContain("tente novamente");
  });
});
