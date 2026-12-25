/**
 * The shopping guide under the bundles. What each one has comes from the shop's
 * own table, the one that delivers the purchase, and the rates from the wallet
 * rules, so the text never drifts from what the player receives.
 */
import { Link } from "@tanstack/react-router";

import { formatPrice, PACK_BY_KEY } from "@/game/store-catalog";
import {
  careerValue,
  parseOfferContents,
  TRAINING_BOOST_EVOLUTION_PCT,
  TRAINING_BOOST_RECOVERY,
} from "@/game/store-value";
import { salePrice, useStoreCatalog } from "@/hooks/useStoreCatalog";
import { catalogMessages } from "@/i18n/catalog-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { careerValueText, productMessages, productName } from "@/i18n/product-messages";
import { useT } from "@/i18n/provider";
import {
  COIN_EXCHANGE,
  INJURY_RECOVERY_WEEKS,
  PREMIUM_SCOUT_REPORT_SIZE,
  SEASON_PASS_WEEKLY_COINS,
} from "@/lib/wallet-rules";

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
  const { data: products = [] } = useStoreCatalog();
  const livePass = products.find((product) => product.key === "season_pass");
  const pass = livePass
    ? { cents: salePrice(livePass).cents, currency: livePass.currency }
    : { cents: PACK_BY_KEY["season_pass"]!.priceCents, currency: "brl" };
  const rows = products.map((product) => {
    const annual = product.key === "season_pass_annual";
    const value = careerValue(product.kind, parseOfferContents(product.contents), { annual });
    const { cents } = salePrice(product);
    const price = formatPrice(cents, product.currency, locale);
    return {
      key: product.key,
      name: productName(product.key, locale, product.name),
      price,
      cost: product.kind === "pass" ? `${price} ${annual ? bundle.annual : bundle.month}` : price,
      total: value.coinEquivalent,
      perReal: Math.round(value.coinEquivalent / (cents / 100)),
      inside: careerValueText(value, lang, locale).benefits,
      coins: product.kind === "coins",
    };
  });
  const coinRows = rows.filter((row) => row.coins);
  const largest = coinRows.reduce((a, b) => (b.total > a.total ? b : a), coinRows[0]!);
  /** The note praises the largest bundle, so it is there only while that is true. */
  const largestPaysMost =
    coinRows.length > 1 &&
    coinRows.every((row) => row === largest || row.perReal < largest.perReal);
  const list = (text: string) => text.split("|").map((line) => <li key={line}>{line}</li>);
  const head = (columns: string) => (
    <thead>
      <tr>
        {columns.split("|").map((column) => (
          <th key={column} scope="col">
            {column}
          </th>
        ))}
      </tr>
    </thead>
  );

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
        {rows.length ? (
          <>
            <table>
              {head(words.columns)}
              <tbody>
                {coinRows.map(({ key, name, price, total, perReal }) => (
                  <tr key={key}>
                    <th scope="row">{name}</th>
                    <td>{price}</td>
                    <td>{total.toLocaleString(locale)}</td>
                    <td>{perReal}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {largestPaysMost ? <p>{words.worthNote}</p> : null}
          </>
        ) : null}
      </section>
      {rows.length ? (
        <section>
          <h3>{words.allTitle}</h3>
          <table className="store-words">
            {head(words.allColumns)}
            <tbody>
              {rows.map(({ key, name, cost, inside }) => (
                <tr key={key}>
                  <th scope="row">
                    {name}
                    <small>{cost}</small>
                    {key === "starter_bundle" ? <small>{bundle.once}</small> : null}
                  </th>
                  <td>
                    <ul>
                      {inside.map(({ kind, title }) => (
                        <li key={kind}>{title}</li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
      <section>
        <h3>{words.passTitle}</h3>
        <p>
          {fillMessage(words.pass, {
            price: formatPrice(pass.cents, pass.currency, locale),
            weekly: SEASON_PASS_WEEKLY_COINS,
            monthly: (SEASON_PASS_WEEKLY_COINS * 4).toLocaleString(locale),
          })}
        </p>
        <table className="store-words">
          {head(words.compareColumns)}
          <tbody>
            {fillMessage(words.compare, { weekly: SEASON_PASS_WEEKLY_COINS })
              .split(";")
              .map((row) => row.split("|"))
              .map(([criterion, ...cells]) => (
                <tr key={criterion}>
                  <th scope="row">{criterion}</th>
                  {cells.map((cell) => (
                    <td key={cell}>{cell}</td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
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
              weeks: INJURY_RECOVERY_WEEKS,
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
