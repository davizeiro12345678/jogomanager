import { describe, expect, it, vi } from "vitest";

import { resolveValidatedStripePrice, type ServerStoreProduct } from "./store-products.server";

function product(overrides: Partial<ServerStoreProduct> = {}): ServerStoreProduct {
  return {
    key: "scout_pack",
    name: "Pacote de olheiro",
    description: "10 relatórios de olheiro",
    priceCents: 1490,
    currency: "brl",
    kind: "scout",
    active: true,
    stripeLookupKey: "scout_pack",
    contents: {
      coins: 0,
      scoutReports: 10,
      trainingBoosts: 0,
      injuryTreatments: 0,
      opponentReports: 0,
      themes: [],
    },
    salePercentOff: 0,
    ...overrides,
  };
}

describe("server checkout package policy gate", () => {
  it.each([
    ["mystery_box", "lootbox"],
    ["theme_pack", "cosmetic"],
  ])("blocks %s before the Stripe price lookup", async (key, kind) => {
    const list = vi.fn();
    const stripe = { prices: { list } } as never;

    await expect(
      resolveValidatedStripePrice(
        stripe,
        product({
          key,
          kind,
          contents: {
            coins: 10,
            scoutReports: 0,
            trainingBoosts: 0,
            injuryTreatments: 0,
            opponentReports: 0,
            themes: [],
          },
        }),
      ),
    ).rejects.toThrow(/não está liberado/);

    expect(list).not.toHaveBeenCalled();
  });

  it("keeps an approved product eligible for validated checkout price lookup", async () => {
    const list = vi.fn().mockResolvedValue({
      data: [{ lookup_key: "scout_pack", unit_amount: 1490, currency: "brl" }],
    });
    const stripe = { prices: { list } } as never;

    await expect(resolveValidatedStripePrice(stripe, product())).resolves.toMatchObject({
      lookup_key: "scout_pack",
      unit_amount: 1490,
    });
    expect(list).toHaveBeenCalledWith({ lookup_keys: ["scout_pack"], active: true, limit: 2 });
  });
});
