/**
 * The shopping guide under the bundles. Its numbers come from the same
 * catalogue and wallet rules the game uses, so the text never drifts from what
 * the player receives.
 */
import { Link } from "@tanstack/react-router";

import { formatPrice, PACK_BY_KEY, STORE_PACKS } from "@/game/store-catalog";
import { TRAINING_BOOST_EVOLUTION_PCT, TRAINING_BOOST_RECOVERY } from "@/game/store-value";
import { catalogMessages } from "@/i18n/catalog-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { productMessages, productName } from "@/i18n/product-messages";
import { useT } from "@/i18n/provider";
import {
  COIN_EXCHANGE,
  PREMIUM_SCOUT_REPORT_SIZE,
  SEASON_PASS_WEEKLY_COINS,
} from "@/lib/wallet-rules";

/** Reports and boosts that come with each coin bundle, as in the catalogue. */
const EXTRAS = {
  coins_starter: [1, 0],
  coins_small: [2, 0],
  coins_medium: [5, 2],
  coins_large: [10, 5],
} as const;
const LINKS = [
  "/loja",
  "/compras",
  "/contato",
  "/perguntas-frequentes",
  "/termos",
  "/privacidade",
] as const;

export function ProdutosGuide() {
  const { lang } = useT();
  const words = catalogMessages(lang);
  const bundle = productMessages(lang);
  const locale = featureMessageLanguage(lang);
  const pass = PACK_BY_KEY["season_pass"]!;
  const rows = Object.entries(EXTRAS).map(([key, [reports, boosts]]) => {
    const pack = PACK_BY_KEY[key]!;
    const total =
      pack.coins + reports * COIN_EXCHANGE.scout_report + boosts * COIN_EXCHANGE.training_boost;
    return { key, pack, total, perReal: total / (pack.priceCents / 100) };
  });
  const list = (text: string) => text.split("|").map((line) => <li key={line}>{line}</li>);

  return (
    <article className="store-guide" aria-labelledby="guide-title" lang={locale} dir="ltr">
      <h2 id="guide-title">{words.guide}</h2>
      <section>
        <h3>{words.freeTitle}</h3>
        <p>{words.free}</p>
      </section>
      <section>
        <h3>{words.fitTitle}</h3>
        <ul>{list(words.fit)}</ul>
      </section>
      <section>
        <h3>{words.worthTitle}</h3>
        <p>
          {fillMessage(words.worth, {
            report: COIN_EXCHANGE.scout_report,
            boost: COIN_EXCHANGE.training_boost,
          })}
        </p>
        <table>
          <thead>
            <tr>
              {words.columns.split("|").map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, pack, total, perReal }) => (
              <tr key={key}>
                <th scope="row">{productName(key, locale)}</th>
                <td>{formatPrice(pack.priceCents, pack.currency, locale)}</td>
                <td>{total.toLocaleString(locale)}</td>
                <td>{Math.round(perReal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>{words.worthNote}</p>
      </section>
      <section>
        <h3>{words.allTitle}</h3>
        <ul className="store-prices">
          {STORE_PACKS.map((pack) => (
            <li key={pack.key}>
              <span>
                {productName(pack.key, locale)}
                {pack.key === "starter_bundle" ? <small>{bundle.once}</small> : null}
              </span>
              <span>
                <strong>{formatPrice(pack.priceCents, pack.currency, locale)}</strong>
                {pack.recurring ? (
                  <small>{pack.recurring === "year" ? bundle.annual : bundle.month}</small>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>{words.passTitle}</h3>
        <p>
          {fillMessage(words.pass, {
            price: formatPrice(pass.priceCents, pass.currency, locale),
            weekly: SEASON_PASS_WEEKLY_COINS,
            monthly: (SEASON_PASS_WEEKLY_COINS * 4).toLocaleString(locale),
          })}
        </p>
        <p>{words.passNote}</p>
      </section>
      <section>
        <h3>{words.itemsTitle}</h3>
        <ul>
          {list(
            fillMessage(words.items, {
              n: PREMIUM_SCOUT_REPORT_SIZE,
              evolution: TRAINING_BOOST_EVOLUTION_PCT,
              recovery: TRAINING_BOOST_RECOVERY,
            }),
          )}
        </ul>
      </section>
      <section>
        <h3>{words.stepsTitle}</h3>
        <ol>{list(words.steps)}</ol>
      </section>
      <section>
        <h3>{words.helpTitle}</h3>
        <p>{words.help}</p>
        <nav className="store-links" aria-label={words.helpTitle}>
          {words.links.split("|").map((label, i) => (
            <Link key={label} to={LINKS[i]!}>
              {label}
            </Link>
          ))}
        </nav>
      </section>
    </article>
  );
}
