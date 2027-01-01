import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isGameCheckoutSession, isGameSubscription } from "./fulfillment.server";

/** Answers the real queries by table, so a wrong column or table is caught here. */
function database(rows: Record<string, (query: URLSearchParams) => unknown[]>) {
  const fetcher = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const table = url.pathname.split("/").at(-1) ?? "";
    return Response.json(rows[table]?.(url.searchParams) ?? []);
  });
  vi.stubGlobal("fetch", fetcher);
}

const subscription = (lookupKey: string | null) =>
  ({
    id: "sub_1",
    metadata: {},
    items: { data: [{ price: { id: "price_1", lookup_key: lookupKey, metadata: {} } }] },
  }) as unknown as Stripe.Subscription;

const shop = {
  store_products: (query: URLSearchParams) =>
    query.get("stripe_lookup_key")?.includes("season_pass_monthly")
      ? [{ stripe_lookup_key: "season_pass_monthly" }]
      : [],
};

describe("payments of the same Stripe account that are not from the game", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://payments.supabase.invalid");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_payments_fixture");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("recognises the pass by its Stripe lookup key, which is not the shop key", async () => {
    database(shop);
    expect(await isGameSubscription(subscription("season_pass_monthly"))).toBe(true);
    expect(await isGameSubscription(subscription("consulting_monthly"))).toBe(false);
    expect(await isGameSubscription(subscription(null))).toBe(false);
  });

  it("recognises a subscription it already synced, whatever it sells now", async () => {
    database({ subscriptions: () => [{ stripe_subscription_id: "sub_1" }] });
    expect(await isGameSubscription(subscription(null))).toBe(true);
  });

  it("recognises only the checkouts the game opened", async () => {
    database({
      checkout_session_owners: (query) =>
        query.get("session_id") === "eq.cs_game" ? [{ session_id: "cs_game" }] : [],
    });
    expect(await isGameCheckoutSession("cs_game")).toBe(true);
    expect(await isGameCheckoutSession("cs_other")).toBe(false);
  });

  it("fails, so Stripe repeats the event, when the database does not answer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ message: "down" }, { status: 400 })),
    );
    await expect(isGameCheckoutSession("cs_game")).rejects.toThrow("down");
    await expect(isGameSubscription(subscription(null))).rejects.toThrow("down");
  });
});
