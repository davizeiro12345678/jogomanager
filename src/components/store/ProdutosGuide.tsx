/**
 * The shopping guide under the bundles. Its numbers come from the same
 * catalogue and wallet rules the game uses, so the text never drifts from what
 * the player receives.
 */
import { Link } from "@tanstack/react-router";

import { formatPrice, PACK_BY_KEY, STORE_PACKS } from "@/game/store-catalog";
import {
  careerValue,
  type OfferContents,
  parseOfferContents,
  TRAINING_BOOST_EVOLUTION_PCT,
  TRAINING_BOOST_RECOVERY,
} from "@/game/store-value";
import { catalogMessages } from "@/i18n/catalog-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { careerValueText, productMessages, productName } from "@/i18n/product-messages";
import { useT } from "@/i18n/provider";
import {
  COIN_EXCHANGE,
  PREMIUM_SCOUT_REPORT_SIZE,
  SEASON_PASS_WEEKLY_COINS,
} from "@/lib/wallet-rules";

/** What each bundle has besides its coins, as in the catalogue. */
const INSIDE: Readonly<Record<string, Partial<OfferContents>>> = {
  coins_starter: { scoutReports: 1 },
  coins_small: { scoutReports: 2 },
  coins_medium: { scoutReports: 5, trainingBoosts: 2 },
  coins_large: { scoutReports: 10, trainingBoosts: 5, themes: ["premium_gold"] },
  celebration_pack: { themes: ["celebration_extra"] },
  stadium_pack: { themes: ["stadium_mow", "stadium_tifo"] },
  scout_pack: { scoutReports: 15, trainingBoosts: 1 },
  training_pack: { scoutReports: 3, trainingBoosts: 10 },
  theme_pack: { themes: ["premium_gold", "premium_carbon", "neon_stadium", "stadium_mow"] },
  starter_bundle: { scoutReports: 3, trainingBoosts: 2, injuryTreatments: 2 },
  club_kit_pack: { themes: ["celebration_extra", "stadium_tifo", "premium_gold"] },
  tactical_pack: { opponentReports: 10 },
  medical_pack: { injuryTreatments: 5 },
};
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
  const rows = STORE_PACKS.map((pack) => {
    const contents = parseOfferContents({ coins: pack.coins, ...INSIDE[pack.key] });
    const value = careerValue(pack.kind, contents, { annual: pack.recurring === "year" });
    return {
      pack,
      name: productName(pack.key, locale),
      price: formatPrice(pack.priceCents, pack.currency, locale),
      total: value.coinEquivalent,
      inside: careerValueText(value, lang, locale).benefits,
    };
  });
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
        <table>
          {head(words.columns)}
          <tbody>
            {rows
              .filter(({ pack }) => pack.key.startsWith("coins_"))
              .map(({ pack, name, price, total }) => (
                <tr key={pack.key}>
                  <th scope="row">{name}</th>
                  <td>{price}</td>
                  <td>{total.toLocaleString(locale)}</td>
                  <td>{Math.round(total / (pack.priceCents / 100))}</td>
                </tr>
              ))}
          </tbody>
        </table>
        <p>{words.worthNote}</p>
      </section>
      <section>
        <h3>{words.allTitle}</h3>
        <table className="store-words">
          {head(words.allColumns)}
          <tbody>
            {rows.map(({ pack, name, price, inside }) => (
              <tr key={pack.key}>
                <th scope="row">
                  {name}
                  <small>
                    {price}
                    {pack.recurring
                      ? ` ${pack.recurring === "year" ? bundle.annual : bundle.month}`
                      : null}
                  </small>
                  {pack.key === "starter_bundle" ? <small>{bundle.once}</small> : null}
                </th>
                <td>
                  <ul>
                    {inside.map(({ kind, title, hint }) => (
                      <li key={kind}>{kind === "cosmetic" ? hint : title}</li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
