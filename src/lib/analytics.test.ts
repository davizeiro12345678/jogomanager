import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  opt_out_capturing: vi.fn(),
  opt_in_capturing: vi.fn(),
  has_opted_out_capturing: vi.fn(),
}));

vi.mock("posthog-js/dist/module.slim.no-external.js", () => ({ default: mocks }));
const firebase = vi.hoisted(() => ({ initFirebase: vi.fn(), stopFirebaseAnalytics: vi.fn() }));
vi.mock("./firebase", () => firebase);

let allowed = false;
let decidedAt = "2026-11-27T00:00:00.000Z";

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv("VITE_LOVABLE_CONNECTOR_POSTHOG_API_KEY", "fixture-token");
  vi.stubEnv("VITE_LOVABLE_CONNECTOR_GOOGLE_ANALYTICS_API_KEY", "");
  vi.stubGlobal("window", {
    location: { origin: "https://jogomanager.com" },
    localStorage: {
      getItem: () => JSON.stringify({ analytics: allowed, decidedAt }),
    },
  });
  allowed = false;
  decidedAt = "2026-11-27T00:00:00.000Z";
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("analytics consent and checkout privacy", () => {
  it("stops Firebase when the choice is taken back, and starts it again when it returns", async () => {
    firebase.initFirebase.mockResolvedValue({});
    const { initAnalytics } = await import("./analytics");
    allowed = true;
    await initAnalytics();
    await vi.waitFor(() => expect(firebase.initFirebase).toHaveBeenCalledOnce());
    allowed = false;
    await initAnalytics();
    await vi.waitFor(() => expect(firebase.stopFirebaseAnalytics).toHaveBeenCalledOnce());
    allowed = true;
    await initAnalytics();
    await vi.waitFor(() => expect(firebase.initFirebase).toHaveBeenCalledTimes(2));
  });

  it("stops Firebase when the choice is taken back while it is still starting", async () => {
    let ready = (_app: unknown) => {};
    firebase.initFirebase.mockReturnValue(new Promise((done) => (ready = done)));
    const { initAnalytics } = await import("./analytics");
    allowed = true;
    await initAnalytics();
    await vi.waitFor(() => expect(firebase.initFirebase).toHaveBeenCalledOnce());
    allowed = false;
    ready({});
    await vi.waitFor(() => expect(firebase.stopFirebaseAnalytics).toHaveBeenCalledOnce());
  });

  it("does not initialize or capture with a malformed stored consent date", async () => {
    allowed = true;
    decidedAt = "fixture";
    const { initAnalytics, track } = await import("./analytics");
    expect(await initAnalytics()).toBeNull();
    track("compra_concluida");
    expect(mocks.init).not.toHaveBeenCalled();
    expect(mocks.capture).not.toHaveBeenCalled();
  });

  it("loads only after consent, removes checkout identifiers and stops after revocation", async () => {
    const { initAnalytics, track } = await import("./analytics");
    await initAnalytics();
    expect(mocks.init).not.toHaveBeenCalled();
    allowed = true;
    await initAnalytics();
    expect(mocks.init).toHaveBeenCalledOnce();
    const config = mocks.init.mock.calls[0]![1] as {
      before_send: (event: { properties: Record<string, string> }) => unknown;
    };
    const event = {
      properties: {
        $current_url: "https://jogomanager.com/checkout/return?session_id=cs_fixture#payment",
        $referrer: "https://example.com/private/path?email=user@example.com",
      },
    };
    expect(config.before_send(event)).toEqual({
      properties: {
        $current_url: "https://jogomanager.com/checkout/return",
        $referrer: "https://example.com",
      },
    });
    track("decisao_bastidor_confirmada");
    expect(mocks.capture).toHaveBeenCalledOnce();
    allowed = false;
    await initAnalytics();
    expect(mocks.opt_out_capturing).toHaveBeenCalledOnce();
    expect(config.before_send(event)).toBeNull();
    track("compra_concluida");
    expect(mocks.capture).toHaveBeenCalledOnce();
  });
});
