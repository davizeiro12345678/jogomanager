import { careerValue, parseOfferContents } from "@/game/store-value";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { careerValueText, productMessages } from "@/i18n/product-messages";
import { useT } from "@/i18n/provider";

/** "What changes in your career", shown on each offer before the payment. */
export function CareerValueBox({
  kind,
  contents,
  annual = false,
  description,
}: {
  kind: string;
  contents: unknown;
  annual?: boolean;
  /** The shop's own sentence about the bundle, when there is one to show. */
  description?: string | undefined;
}) {
  const { lang } = useT();
  const value = careerValue(kind, parseOfferContents(contents), { annual });
  // Without the list of contents the shop's own sentence still says what it is.
  if (!value.benefits.length)
    return description ? <p className="product-lead">{description}</p> : null;
  const text = careerValueText(value, lang, featureMessageLanguage(lang));
  return (
    <section aria-label={productMessages(lang).inside}>
      <p className="product-lead">{description || text.lead}</p>
      <ul className="product-list">
        {text.benefits.map((benefit) => (
          <li key={benefit.kind}>
            <strong>{benefit.title}</strong>
            <small>{benefit.hint}</small>
          </li>
        ))}
      </ul>
      {text.equals ? <p className="store-note">{text.equals}</p> : null}
    </section>
  );
}
