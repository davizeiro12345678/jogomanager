import { LedgerEntry } from "@/components/game/LedgerEntry";
import { ChangingNumber } from "@/components/ui/changing-number";
import { toneFor } from "@/components/ui/hud-tone";
import type { SeasonStanding } from "@/game/career-desk";
import { formatMoney, formatWage, wageBill } from "@/game/economy";
import type { CareerState } from "@/game/types";
import type { DashboardMessages } from "@/i18n/dashboard-messages";
import { fillMessage } from "@/i18n/feature-messages";

/** Four figures of the season on one ruled line; each opens its own page. */
export function SeasonLedger({
  career,
  standing,
  available,
  locale,
  words,
}: {
  career: CareerState;
  standing: SeasonStanding;
  available: number;
  /** The language of `words`: figures inside a sentence follow the sentence. */
  locale: string;
  words: DashboardMessages;
}) {
  const players = Object.values(career.players);
  const condition = players.reduce((sum, p) => sum + p.condition, 0) / Math.max(1, players.length);
  const trust = Math.round(career.approval);
  return (
    <div className="file-ledger">
      <LedgerEntry
        to="/league"
        label={words.position}
        value={
          standing.started && standing.position
            ? fillMessage(words.place, { n: standing.position })
            : words.noPlace
        }
        note={standing.started ? (standing.onTarget ? words.onTarget : words.offTarget) : undefined}
        tone={standing.started ? (standing.onTarget ? "good" : "warn") : undefined}
        hint={`${fillMessage(standing.points === 1 ? words.pointsOne : words.points, { n: standing.points })} · ${fillMessage(words.goal, { n: career.objective })}`}
      />
      <LedgerEntry
        to="/board"
        label={words.board}
        value={<ChangingNumber value={trust} format={(value) => `${value}%`} />}
        tone={toneFor(trust)}
        hint={fillMessage(words.boardHint, {
          fans: Math.round(career.fanApproval),
          pressure: Math.round(career.pressure),
        })}
      />
      <LedgerEntry
        to="/finances"
        label={words.cash}
        value={
          <ChangingNumber
            value={career.finances.budget}
            format={(value) => formatMoney(value, 1, locale)}
          />
        }
        hint={fillMessage(words.cashHint, {
          wages: formatWage(wageBill(players), locale),
          sponsor: formatMoney(career.sponsor, 1, locale),
        })}
      />
      <LedgerEntry
        to="/squad"
        label={words.condition}
        value={`${Math.round(condition)}%`}
        tone={toneFor(condition, { good: 82, warn: 65 })}
        hint={fillMessage(words.conditionHint, { n: available, total: players.length })}
      />
    </div>
  );
}
