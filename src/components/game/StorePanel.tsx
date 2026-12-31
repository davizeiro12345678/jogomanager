import { useQuery } from "@tanstack/react-query";
import { useLocation } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";

import { CheckoutArea } from "@/components/store/CheckoutArea";
import { CouponRedeem } from "@/components/store/CouponRedeem";
import { GuestSignInButton, GuestSignInNotice } from "@/components/store/GuestSignInNotice";
import { ManageSubscription } from "@/components/store/ManageSubscription";
import { ProductCard } from "@/components/store/ProductCard";
import { WalletActions } from "@/components/store/WalletActions";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/ui/content-state";
import { recordAdMetric } from "@/features/ads/ad-manager";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { useStoreCatalog } from "@/hooks/useStoreCatalog";
import { useStripeCheckout } from "@/hooks/useStripeCheckout";
import { isSubscriptionActive, useSubscription } from "@/hooks/useSubscription";
import { useT } from "@/i18n/context";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { paymentAnswer, paymentMessages } from "@/i18n/payment-messages";
import { themeNames } from "@/i18n/product-messages";
import { storeAccountMessages } from "@/i18n/store-account-messages";
import { storePanelMessages } from "@/i18n/store-panel-messages";
import { walletMessages } from "@/i18n/wallet-messages";
import { getConfiguredSupabaseClient } from "@/integrations/supabase/client";
import { withPaymentTimeout } from "@/lib/embedded-checkout";
import { friendlyError } from "@/lib/friendly-error";
import { getCheckoutAvailability } from "@/lib/payments-status.functions";
import { reportSilent } from "@/lib/silent-errors";
import { getStripeEnvironment } from "@/lib/stripe";
import "@/components/store/store.css";

const EMPTY_WALLET = {
  coins: 0,
  season_pass: false,
  season_pass_until: null as string | null,
  scout_reports: 0,
  training_boosts: 0,
  injury_treatments: 0,
  opponent_reports: 0,
  unlocked_themes: [] as string[],
};
type Wallet = typeof EMPTY_WALLET;

/**
 * The shop itself: on its own page and inside the match. What the account has,
 * the bundles, and the payment in their place once one is chosen.
 */
export function StorePanel({ next = "/loja", columns = 2 }: { next?: string; columns?: 1 | 2 }) {
  const { lang } = useT();
  const locale = featureMessageLanguage(lang);
  const accountCopy = storeAccountMessages(lang);
  const panelCopy = storePanelMessages(lang);
  const words = walletMessages(lang);
  const kindLabels: Record<string, string> = {
    coins: panelCopy.kindCoins,
    scout: panelCopy.kindScout,
    training: panelCopy.kindTraining,
    cosmetic: panelCopy.kindCosmetic,
    pass: panelCopy.kindPass,
    medical: panelCopy.kindMedical,
    tactical: panelCopy.kindTactical,
  };
  const userId = useAuthUserId();
  const signedIn = userId === undefined ? null : userId !== null;
  const fetchAvailability = useServerFn(getCheckoutAvailability);
  const availability = useQuery({
    queryKey: ["checkout-availability"],
    queryFn: () => withPaymentTimeout(fetchAvailability()),
    staleTime: 30_000,
    retry: 1,
  });
  let matchingEnvironment = false;
  try {
    matchingEnvironment = availability.data?.environment === getStripeEnvironment();
  } catch (error) {
    reportSilent("checkout.operation", error, {
      classification: "degradation",
      feature: "checkout",
      phase: "environment",
      dedupeKey: "checkout-environment",
    });
  }
  const checkoutEnabled = matchingEnvironment && availability.data?.account.enabled;
  const refusal = availability.data?.account.message;
  const checkoutMessage = availability.isLoading
    ? panelCopy.checkingPayments
    : refusal
      ? paymentAnswer(refusal, paymentMessages(lang))
      : panelCopy.paymentsUnavailable;
  const search = useLocation({ select: (location) => location.searchStr });
  const { openCheckout, checkoutElement, isOpen, closeCheckout } = useStripeCheckout();
  const [chosenKey, setChosenKey] = useState<string | null>(null);

  // Reading the catalogue is public: visitors and accounts share one query, so
  // the offer never changes after signing in.
  const productsQuery = useStoreCatalog();

  const walletQuery = useQuery({
    queryKey: ["user_wallet", userId],
    enabled: signedIn === true,
    queryFn: async () => {
      const client = getConfiguredSupabaseClient();
      if (!userId || !client) return null;
      const { data, error } = await client
        .from("user_wallet")
        .select(
          "coins, season_pass, season_pass_until, scout_reports, training_boosts, injury_treatments, opponent_reports, unlocked_themes",
        )
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return (data ?? EMPTY_WALLET) as Wallet;
    },
  });
  const wallet = walletQuery.data;
  const refreshWallet = () => void walletQuery.refetch();

  const subscriptionActive = isSubscriptionActive(useSubscription().data);
  const products = productsQuery.data ?? [];
  // An old link may name a bundle that is no longer sold: then nothing is marked.
  const linked = new URLSearchParams(search).get("produto");
  const selectedProduct = products.some((p) => p.key === linked) ? linked : null;

  // The bundle with the most coins for the money, so nobody has to work it out.
  const bestValueKey = products
    .filter((p) => p.coins > 0 && p.price_cents > 0)
    .reduce<{ key: string; ratio: number } | null>((best, p) => {
      const ratio = p.coins / p.price_cents;
      return !best || ratio > best.ratio ? { key: p.key, ratio } : best;
    }, null)?.key;

  function buy(productKey: string) {
    // The public catalog is available to everyone; payment requires a session.
    if (signedIn !== true || !checkoutEnabled || isOpen) return;
    setChosenKey(productKey);
    void import("@/lib/analytics").then((m) =>
      m.track("checkout_iniciado", { produto: productKey }),
    );
    try {
      openCheckout({
        productKey,
        returnUrl: `${window.location.origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
      });
    } catch (error) {
      reportSilent("checkout.operation", error, {
        classification: "fatal",
        feature: "checkout",
        phase: "open",
        dedupeKey: "checkout-open",
      });
      toast.error(friendlyError(error, panelCopy.checkoutOpenFailed));
    }
  }

  function leaveCheckout() {
    closeCheckout();
    // Back to the bundle the player came from, not to the top of the page.
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(`#store-product-${chosenKey} button`)?.focus(),
    );
  }

  if (isOpen)
    return (
      <div lang={locale} dir="ltr">
        <CheckoutArea
          title={panelCopy.checkoutTitle}
          close={panelCopy.close}
          onClose={leaveCheckout}
        >
          {checkoutElement}
        </CheckoutArea>
      </div>
    );

  return (
    <div lang={locale} dir="ltr">
      {signedIn === true ? (
        <section className="store-panel" aria-label={words.wallet}>
          {wallet ? (
            <dl className="store-figures">
              {(
                [
                  [words.coins, wallet.coins, true],
                  [words.reports, wallet.scout_reports],
                  [words.boosts, wallet.training_boosts],
                  [words.treatments, wallet.injury_treatments],
                  [words.rival, wallet.opponent_reports],
                ] as const
              ).map(([label, amount, always]) =>
                amount || always ? (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{amount.toLocaleString(locale)}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          ) : walletQuery.isError ? (
            <StatePanel
              state={{ kind: "error", onRetry: refreshWallet, retryLabel: panelCopy.tryAgain }}
            />
          ) : (
            <StatePanel state={{ kind: "loading", label: words.wallet, rows: 1 }} />
          )}
          {subscriptionActive && wallet?.season_pass_until ? (
            <p className="store-note">
              {fillMessage(words.pass, {
                date: new Date(wallet.season_pass_until).toLocaleDateString(locale),
              })}
            </p>
          ) : null}
          <ManageSubscription apart={columns === 1} />
          {wallet?.unlocked_themes.length ? (
            <p className="store-note">
              {fillMessage(words.themes, { list: themeNames(wallet.unlocked_themes, locale) })}
            </p>
          ) : null}
          {wallet ? (
            <WalletActions
              coins={wallet.coins}
              passActive={subscriptionActive}
              onChanged={refreshWallet}
            />
          ) : null}
        </section>
      ) : (
        <GuestSignInNotice pending={signedIn === null} next={next} />
      )}

      {signedIn === true && !checkoutEnabled ? (
        <div role="status" className="store-panel">
          <div className="store-row">
            <p className="store-grow">{checkoutMessage}</p>
            {availability.isLoading ? null : (
              <Button
                type="button"
                variant="outline"
                loading={availability.isFetching}
                onClick={() => void availability.refetch()}
              >
                {panelCopy.retryPayments}
              </Button>
            )}
          </div>
        </div>
      ) : null}

      {productsQuery.isLoading ? (
        <StatePanel state={{ kind: "loading", label: panelCopy.loadingProducts, rows: 6 }} />
      ) : productsQuery.isError ? (
        <StatePanel
          state={{
            kind: "error",
            title: panelCopy.catalogUnavailable,
            onRetry: () => void productsQuery.refetch(),
            retryLabel: panelCopy.tryAgain,
          }}
        />
      ) : products.length === 0 ? (
        <StatePanel state={{ kind: "empty", title: panelCopy.noProducts }} />
      ) : (
        <>
          <p className="store-note mb-4">
            {selectedProduct ? panelCopy.selectedProduct : panelCopy.catalogNote}
          </p>
          <div className={columns === 1 ? "grid gap-4" : "store-grid"}>
            {products.map((p) => {
              const best = p.key === bestValueKey;
              const owned = p.kind === "pass" && subscriptionActive;
              return (
                <ProductCard
                  key={p.key}
                  id={`store-product-${p.key}`}
                  product={p}
                  kind={kindLabels[p.kind] ?? p.kind}
                  note={best ? panelCopy.bestValue : undefined}
                  chosen={selectedProduct ? selectedProduct === p.key : best}
                  onMouseEnter={() => {
                    if (best) recordAdMetric(`store-${p.key}`, "inventory", "impression");
                  }}
                >
                  {signedIn === false ? (
                    <GuestSignInButton
                      className="w-full"
                      next={`/loja?produto=${encodeURIComponent(p.key)}`}
                    />
                  ) : (
                    <Button
                      type="button"
                      className="w-full"
                      disabled={signedIn === null || !checkoutEnabled || owned}
                      onClick={() => buy(p.key)}
                      onPointerDown={() => {
                        if (best) recordAdMetric(`store-${p.key}`, "inventory", "click");
                      }}
                    >
                      {signedIn === null
                        ? accountCopy.checking
                        : owned
                          ? panelCopy.subscriptionActive
                          : panelCopy.buySafely}
                    </Button>
                  )}
                </ProductCard>
              );
            })}
          </div>
        </>
      )}

      {signedIn === true ? (
        <div className="store-panel mt-6">
          <CouponRedeem onRedeemed={refreshWallet} />
        </div>
      ) : null}
    </div>
  );
}
