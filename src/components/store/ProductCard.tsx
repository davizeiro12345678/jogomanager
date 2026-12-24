import type { ReactNode } from "react";

import { CareerValueBox } from "@/components/store/CareerValueBox";
import { productArt } from "@/components/store/store-art";
import { salePrice, type StoreCatalogProduct } from "@/hooks/useStoreCatalog";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { productMessages, productName } from "@/i18n/product-messages";
import { useT } from "@/i18n/provider";
import "@/components/store/store.css";

function price(cents: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "BRL",
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toLocaleString(locale)} ${currency}`;
  }
}

/** One bundle: what it is, what it changes, what it costs, one button. */
export function ProductCard({
  product,
  id,
  kind,
  note,
  chosen = false,
  art,
  children,
  ...events
}: {
  product: StoreCatalogProduct;
  id: string;
  /** The kind of bundle, in words. */
  kind: string;
  note?: string | undefined;
  chosen?: boolean;
  /** Takes the place of the picture. */
  art?: ReactNode;
  children: ReactNode;
  onMouseEnter?: () => void;
}) {
  const { lang } = useT();
  const words = productMessages(lang);
  const locale = featureMessageLanguage(lang);
  const annual = product.key === "season_pass_annual";
  const { cents, percent } = salePrice(product);
  return (
    <article id={id} className="product-card" data-chosen={chosen || undefined} {...events}>
      <div className="product-art">
        {art ?? (
          <img src={productArt(product.kind)} alt="" loading="lazy" width={640} height={320} />
        )}
      </div>
      <div className="product-body">
        <div>
          <p className="product-kind">
            {kind}
            {note ? (
              <>
                {" · "}
                <strong>{note}</strong>
              </>
            ) : null}
          </p>
          <h2>{productName(product.key, locale, product.name)}</h2>
        </div>
        <CareerValueBox
          kind={product.kind}
          contents={product.contents}
          annual={annual}
          // The catalogue is written in Portuguese only.
          description={locale === "pt" ? product.description : undefined}
        />
        <div className="product-buy">
          <p className="product-price">
            <strong>{price(cents, product.currency, locale)}</strong>
            {product.kind === "pass" ? <span>{annual ? words.annual : words.month}</span> : null}
            {percent > 0 ? (
              <>
                <s>{price(product.price_cents, product.currency, locale)}</s>
                <span>-{percent}%</span>
              </>
            ) : null}
          </p>
          {product.key === "starter_bundle" ? <p className="store-note">{words.once}</p> : null}
          {children}
        </div>
      </div>
    </article>
  );
}
