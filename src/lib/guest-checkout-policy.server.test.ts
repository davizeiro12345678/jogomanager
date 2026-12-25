import { describe, expect, it, vi } from "vitest";

import { persistGuestCheckoutIntentIfAllowed } from "./guest-checkout-policy.server";

describe("guest checkout package policy gate", () => {
  it.each([
    ["mystery_box", "lootbox"],
    ["theme_pack", "cosmetic"],
  ])("does not persist an intent for %s, whose kind is not on sale", async (key, kind) => {
    const persistIntent = vi.fn().mockResolvedValue({ id: "intent_should_not_exist" });

    await expect(
      persistGuestCheckoutIntentIfAllowed(
        {
          key,
          kind,
          contents: { coins: 10, scoutReports: 0, trainingBoosts: 0, themes: [] },
        },
        persistIntent,
      ),
    ).rejects.toThrow(/não está liberado/);

    expect(persistIntent).not.toHaveBeenCalled();
  });

  it("persists the checkout intent of an approved kind normally", async () => {
    const persistIntent = vi.fn().mockResolvedValue({ id: "scout_intent" });

    await expect(
      persistGuestCheckoutIntentIfAllowed(
        {
          key: "scout_pack",
          kind: "scout",
          contents: { coins: 0, scoutReports: 10, trainingBoosts: 0, themes: [] },
        },
        persistIntent,
      ),
    ).resolves.toEqual({ id: "scout_intent" });
    expect(persistIntent).toHaveBeenCalledTimes(1);
  });
});
