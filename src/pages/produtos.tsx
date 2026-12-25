/** The public list of bundles that are on sale now. It works before signing in. */
import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { toast } from "sonner";

import { GraphicsBoundary } from "@/components/game/GraphicsBoundary";
import { PaymentTestModeBanner } from "@/components/PaymentTestModeBanner";
import { PublicLinks } from "@/components/PublicLinks";
import { CheckoutArea } from "@/components/store/CheckoutArea";
import { GuestSignInButton, GuestSignInNotice } from "@/components/store/GuestSignInNotice";
import { ProductCard } from "@/components/store/ProductCard";
import { ProdutosGuide } from "@/components/store/ProdutosGuide";
import { Button } from "@/components/ui/button";
import { PACK_BY_KEY, type PackKind } from "@/game/store-catalog";
import { useAuthUserId } from "@/hooks/useAuthUserId";
import { useStoreCatalog } from "@/hooks/useStoreCatalog";
import { useStripeCheckout } from "@/hooks/useStripeCheckout";
import { catalogMessages } from "@/i18n/catalog-messages";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { graphicsRecoveryMessages } from "@/i18n/graphics-recovery-messages";
import { useT } from "@/i18n/provider";
import { storeAccountMessages } from "@/i18n/store-account-messages";
import { storePanelMessages } from "@/i18n/store-panel-messages";
import { friendlyError } from "@/lib/friendly-error";
import { PRODUTOS_PATH as PATH } from "@/lib/public-route-paths";
import "@/components/store/store.css";

const PackScene = lazy(() =>
  import("@/components/store/PackScene").then((m) => ({ default: m.PackScene })),
);

export function ProdutosPage() {
  // Read only the session here: the career hook module pulls the whole league
  // catalog into this public page's first load.
  const { lang } = useT();
  const words = catalogMessages(lang);
  const panel = storePanelMessages(lang);
  const kinds: Record<PackKind, string> = {
    coins: panel.kindCoins,
    scout: panel.kindScout,
    training: panel.kindTraining,
    cosmetic: panel.kindCosmetic,
    pass: panel.kindPass,
    medical: panel.kindMedical,
    tactical: panel.kindTactical,
  };
  const userId = useAuthUserId();
  const signedIn = userId === undefined ? null : userId !== null;
  const { data: products = [], isLoading, isError, refetch } = useStoreCatalog();
  const { openCheckout, checkoutElement, isOpen, closeCheckout } = useStripeCheckout();
  const [chosen, setChosen] = useState<string | null>(null);
  const [in3d, setIn3d] = useState<string | null>(null);

  function buy(productKey: string) {
    if (signedIn !== true || isOpen) return;
    setChosen(productKey);
    try {
      openCheckout({
        productKey,
        returnUrl: `${window.location.origin}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
      });
    } catch (err) {
      toast.error(friendlyError(err, words.openFailed));
    }
  }

  function leaveCheckout() {
    closeCheckout();
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${chosen} button`)?.focus());
  }

  return (
    <main className="pitch-bg min-h-dvh">
      <PaymentTestModeBanner />
      <div className="store-page">
        <div lang={featureMessageLanguage(lang)} dir="ltr">
          <h1>{words.title}</h1>
          <p className="store-note store-lead">{words.lead}</p>
          {signedIn === false ? <GuestSignInNotice next="/produtos" /> : null}

          {isOpen ? (
            <CheckoutArea title={words.checkout} close={words.close} onClose={leaveCheckout}>
              {checkoutElement}
            </CheckoutArea>
          ) : isError ? (
            <div role="alert" className="store-panel">
              <p>{words.failed}</p>
              <div>
                <Button type="button" variant="outline" onClick={() => void refetch()}>
                  {words.retry}
                </Button>
              </div>
            </div>
          ) : products.length === 0 ? (
            <p role="status" className="store-panel">
              {isLoading ? `${words.loading}…` : words.empty}
            </p>
          ) : (
            <div className="store-grid">
              {products.map((product) => {
                const kind = product.kind as PackKind;
                const look = PACK_BY_KEY[product.key];
                const open = in3d === product.key;
                return (
                  <ProductCard
                    key={product.key}
                    id={product.key}
                    product={product}
                    kind={kinds[kind] ?? product.kind}
                    art={
                      open && look ? (
                        <ClientOnly>
                          <GraphicsBoundary
                            fallback={
                              <p role="status" className="product-body">
                                {graphicsRecoveryMessages(lang).unavailable}
                              </p>
                            }
                          >
                            <Suspense>
                              <PackScene kind={kind} accent={look.accent} accent2={look.accent2} />
                            </Suspense>
                          </GraphicsBoundary>
                        </ClientOnly>
                      ) : undefined
                    }
                  >
                    {signedIn === false ? (
                      <GuestSignInButton next="/produtos" />
                    ) : (
                      <Button
                        type="button"
                        disabled={signedIn === null}
                        onClick={() => buy(product.key)}
                      >
                        {signedIn ? words.buy : storeAccountMessages(lang).checking}
                      </Button>
                    )}
                    {look ? (
                      <Button
                        type="button"
                        variant="ghost"
                        aria-pressed={open}
                        onClick={() => setIn3d(open ? null : product.key)}
                      >
                        {open ? words.hide3d : words.show3d}
                      </Button>
                    ) : null}
                  </ProductCard>
                );
              })}
            </div>
          )}
        </div>

        <ProdutosGuide />
        <PublicLinks exclude={PATH} />
      </div>
    </main>
  );
}
