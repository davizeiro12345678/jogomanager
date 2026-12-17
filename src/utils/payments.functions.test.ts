import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  environment: vi.fn<() => "sandbox" | "live">(),
  storeProduct: vi.fn(),
  price: vi.fn(),
  discount: vi.fn(),
  ownerInsert: vi.fn(),
  subscription: {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
  },
  stripe: {
    customers: { search: vi.fn(), create: vi.fn() },
    products: { retrieve: vi.fn() },
    checkout: { sessions: { create: vi.fn(), expire: vi.fn() } },
    billingPortal: { sessions: { create: vi.fn() } },
  },
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (value: unknown): unknown => value;
    const builder = {
      middleware: () => builder,
      validator: (fn: (value: unknown) => unknown) => {
        validate = fn;
        return builder;
      },
      handler:
        (fn: (args: { data: unknown; context: unknown }) => unknown) =>
        async ({ data }: { data: unknown }) =>
          fn({
            data: validate(data),
            context: {
              userId: "00000000-0000-4000-8000-000000000001",
              claims: {},
              supabase: { from: () => mocks.subscription },
            },
          }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/stripe.server", () => ({
  createStripeClient: () => mocks.stripe,
  getConfiguredStripeEnvironment: () => mocks.environment(),
  getStripeErrorMessage: (error: Error) => error.message,
}));
vi.mock("@/lib/payments-config.server", () => ({
  assertPaymentsConfigured: () => mocks.environment(),
  PAYMENTS_UNAVAILABLE: "payments unavailable",
}));
vi.mock("@/lib/store-products.server", () => ({
  assertStoreProductKey: () => undefined,
  getServerStoreProduct: mocks.storeProduct,
  getStoreServiceSupabase: () => ({ from: () => ({ insert: mocks.ownerInsert }) }),
  resolveValidatedStripePrice: mocks.price,
  checkoutDiscountParams: mocks.discount,
}));
vi.mock("@/lib/starter-checkout.server", () => ({ recoverStarterCheckout: vi.fn() }));

import { createCheckoutSession, createPortalSession } from "./payments.functions";

const checkout = createCheckoutSession as unknown as (args: {
  data: { productKey: string; returnUrl: string; clientEnvironment: "sandbox" | "live" };
}) => Promise<{ clientSecret?: string; error?: string }>;
const portal = createPortalSession as unknown as (args: {
  data: { returnUrl: string };
}) => Promise<{ url?: string; error?: string }>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.environment.mockReturnValue("sandbox");
  mocks.storeProduct.mockResolvedValue({
    key: "coins_small",
    priceCents: 500,
    currency: "brl",
    contents: {},
  });
  mocks.price.mockResolvedValue({ id: "price_fixture", type: "one_time", product: "prod_fixture" });
  mocks.discount.mockResolvedValue({});
  mocks.ownerInsert.mockResolvedValue({ error: null });
  mocks.stripe.customers.search.mockResolvedValue({ data: [] });
  mocks.stripe.customers.create.mockResolvedValue({ id: "cus_fixture" });
  mocks.stripe.products.retrieve.mockResolvedValue({ name: "Coins" });
  mocks.stripe.checkout.sessions.create.mockResolvedValue({
    id: "cs_test_fixture",
    client_secret: "checkout_fixture",
  });
  mocks.stripe.billingPortal.sessions.create.mockResolvedValue({
    url: "https://billing.stripe.test",
  });
  mocks.subscription.select.mockReturnValue(mocks.subscription);
  mocks.subscription.eq.mockReturnValue(mocks.subscription);
  mocks.subscription.order.mockReturnValue(mocks.subscription);
  mocks.subscription.limit.mockReturnValue(mocks.subscription);
  mocks.subscription.maybeSingle.mockResolvedValue({
    data: { stripe_customer_id: "cus_fixture" },
    error: null,
  });
});

describe("payment return URLs", () => {
  it("starts sandbox checkout for the isolated staging origin", async () => {
    const returnUrl =
      "https://app-staging.jogomanager.com/checkout/return?session_id={CHECKOUT_SESSION_ID}";
    const result = await checkout({
      data: { productKey: "coins_small", returnUrl, clientEnvironment: "sandbox" },
    });
    expect(result.clientSecret).toBe("checkout_fixture");
    expect(mocks.stripe.checkout.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({ return_url: returnUrl }),
    );
    expect(mocks.ownerInsert).toHaveBeenCalledOnce();
  });

  it("allows the sandbox billing portal to return to the staging origin", async () => {
    const returnUrl = "https://app-staging.jogomanager.com/dashboard";
    expect(await portal({ data: { returnUrl } })).toEqual({ url: "https://billing.stripe.test" });
    expect(mocks.stripe.billingPortal.sessions.create).toHaveBeenCalledWith(
      expect.objectContaining({ return_url: returnUrl }),
    );
  });

  it("rejects the staging origin for live payments", async () => {
    mocks.environment.mockReturnValue("live");
    const result = await checkout({
      data: {
        productKey: "coins_small",
        returnUrl: "https://app-staging.jogomanager.com/checkout/return",
        clientEnvironment: "live",
      },
    });
    expect(result.error).toBe("Invalid returnUrl");
    expect(mocks.stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("rejects the staging origin for a live billing portal", async () => {
    mocks.environment.mockReturnValue("live");
    expect(
      await portal({ data: { returnUrl: "https://app-staging.jogomanager.com/dashboard" } }),
    ).toEqual({
      error: "Invalid returnUrl",
    });
    expect(mocks.stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
  });

  it.each([
    "javascript://localhost/checkout/return",
    "https://user:password@jogomanager.com/checkout/return",
    "https://app-staging.jogomanager.com.example.invalid/checkout/return",
    "https://www.app-staging.jogomanager.com/checkout/return",
    "https://app-staging.jogomanager.com:444/checkout/return",
    "https://app-staging.jogomanager.com/wrong-path",
  ])("rejects an invalid checkout return URL: %s", async (returnUrl) => {
    const result = await checkout({
      data: { productKey: "coins_small", returnUrl, clientEnvironment: "sandbox" },
    });
    expect(result.error).toBe("Invalid returnUrl");
    expect(mocks.stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it.each(["javascript://localhost/dashboard", "https://user:password@jogomanager.com/dashboard"])(
    "rejects an invalid billing portal return URL: %s",
    async (returnUrl) => {
      expect(await portal({ data: { returnUrl } })).toEqual({ error: "Invalid returnUrl" });
      expect(mocks.stripe.billingPortal.sessions.create).not.toHaveBeenCalled();
    },
  );

  it.each(["https://jogomanager.com/checkout/return", "http://localhost:3000/checkout/return"])(
    "keeps supported checkout return URLs working: %s",
    async (returnUrl) => {
      const result = await checkout({
        data: { productKey: "coins_small", returnUrl, clientEnvironment: "sandbox" },
      });
      expect(result.clientSecret).toBe("checkout_fixture");
    },
  );

  it.each([
    "http://localhost:3000/checkout/return",
    "https://evil.lovable.app/checkout/return",
    "https://evil.lovableproject.com/checkout/return",
  ])("rejects sandbox/preview return URL in live mode: %s", async (returnUrl) => {
    mocks.environment.mockReturnValue("live");
    const result = await checkout({
      data: { productKey: "coins_small", returnUrl, clientEnvironment: "live" },
    });
    expect(result.error).toBe("Invalid returnUrl");
    expect(mocks.stripe.checkout.sessions.create).not.toHaveBeenCalled();
  });
});
