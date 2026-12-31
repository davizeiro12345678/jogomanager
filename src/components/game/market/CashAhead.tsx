import type { CSSProperties } from "react";

import { SectionCard } from "@/components/game/screen-parts";
import { formatMoney } from "@/game/economy";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { financeLeversMessages } from "@/i18n/finance-levers-messages";
import { useT } from "@/i18n/provider";
import type { CashAhead as Ahead } from "./money-week";

/**
 * The cash after each of the next rounds. Every bar has its figure written
 * beside it, so the list says the same without the drawing.
 */
export function CashAhead({ cash, ahead }: { cash: number; ahead: Ahead }) {
  const { lang } = useT();
  const words = financeLeversMessages(lang);
  const locale = featureMessageLanguage(lang);
  const money = (value: number) => formatMoney(value, 1, locale);
  const { weeks, endsIn, overdrawn } = ahead;
  const top = Math.max(cash, ...weeks.map((week) => week.closingCash), 0);
  // A club in debt has no cash to draw: its bars are what it owes, in red.
  const debt = Math.max(0, ...weeks.map((week) => -week.closingCash));
  const share = (closing: number) =>
    top > 0 ? Math.max(0, closing / top) : debt > 0 ? -closing / debt : 0;
  return (
    <SectionCard
      title={
        weeks.length === 1 ? words.aheadOne : fillMessage(words.ahead, { n: String(weeks.length) })
      }
    >
      <p className="font-semibold">
        {overdrawn
          ? fillMessage(words.red, { cash: money(cash) })
          : endsIn === null
            ? words.lasts
            : fillMessage(words.ends, { n: endsIn })}
      </p>
      <p className="file-note">{fillMessage(words.today, { cash: money(cash) })}</p>
      <ol className="cash-ahead">
        {weeks.map(({ round, homeGame, played, closingCash }) => (
          <li key={round} data-out={closingCash < 0 || undefined}>
            <span>
              {fillMessage(words.round, { n: round })}
              <small>{played ? (homeGame ? words.home : words.away) : words.rest}</small>
            </span>
            <span className="cash-bar" aria-hidden="true">
              <i style={{ "--share": share(closingCash) } as CSSProperties} />
            </span>
            <strong>{money(closingCash)}</strong>
            {round === endsIn ? <em>{words.over}</em> : null}
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}
