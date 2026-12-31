import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { useCareerChange } from "@/components/game/career-change";
import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { loanNote } from "@/components/game/loan-note";
import { Button } from "@/components/ui/button";
import { keepsGoalkeeper } from "@/game/career-departure";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney, formatWage } from "@/game/economy";
import { playerForDisplay } from "@/game/player-development";
import { bidFor, sellToClub } from "@/game/realMarket";
import { releasePlayer } from "@/game/transfers";
import type { CareerState, Player } from "@/game/types";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { marketCompareMessages } from "@/i18n/market-compare-messages";
import { marketMessages } from "@/i18n/market-messages";
import { useT } from "@/i18n/provider";
import { MINIMUM_SQUAD, percentFromValue } from "./market-compare";
import { marketWish } from "./market-filters";
import { shortMoney } from "./money-week";

const SHOWN = 8;
const PANEL = "market-own";

/** Your own squad, closed until asked for. A name opens what leaving would mean. */
export function SellPanel({
  career,
  locked,
  update,
}: {
  career: CareerState;
  locked: boolean;
  update: (next: CareerState) => boolean;
}) {
  const { lang } = useT();
  const words = marketMessages(lang);
  const copy = marketCompareMessages(lang);
  const locale = featureMessageLanguage(lang);
  const change = useCareerChange(update);
  // Whoever comes to cut the wage bill finds it open, the dearest first.
  const [cutting] = useState(() => marketWish()?.kind === "wages");
  const [order, setOrder] = useState<"ovr" | "wage">(cutting ? "wage" : "ovr");
  const [all, setAll] = useState(false);
  const money = (value: number) => formatMoney(value, 1, locale);
  const cash = career.finances.budget;
  const players = Object.values(career.players)
    .filter((p) => p.clubId === career.clubId)
    .map((p) => playerForDisplay(p, career))
    .sort((a, b) => (order === "wage" ? b.wage - a.wage : 0) || a.ovr - b.ovr);
  const buyers = Object.values(CLUBS)
    .filter((c) => c.id !== career.clubId)
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 40);

  const leaving = (p: Player) => {
    const buyer = buyers[Math.abs(p.name.length * 7 + p.number) % buyers.length]!;
    const fee = bidFor(career, p, buyer.id);
    const percent = percentFromValue(fee, p.value);
    const severance = p.value * 0.2;
    const wage = formatWage(p.wage, locale);
    const release = fillMessage(words.release, { fee: money(severance) });
    return (
      <>
        <p>
          {fillMessage(words.buyer, { club: buyer.name, fee: money(fee) })}.{" "}
          {percent === null
            ? null
            : fillMessage(percent < 0 ? copy.below : percent > 0 ? copy.above : copy.even, {
                n: Math.abs(percent),
                value: money(p.value),
              })}
        </p>
        <div className="money-actions mt-3">
          <AskFirst
            label={words.sell}
            subject={p.name}
            variant="outline"
            disabled={locked}
            question={fillMessage(words.sureSell, { player: p.name })}
            detail={`${fillMessage(copy.saleIn, { fee: money(fee), cash: money(cash + fee), wage })} ${copy.noWay}`}
            yes={words.sell}
            no={words.keep}
            onYes={() =>
              change(career, {
                apply: (now) => sellToClub(now, p.id, buyer.id, fee),
                refused: words.refused,
                done: fillMessage(copy.sold, { player: p.name, fee: money(fee) }),
                focus: PANEL,
              })
            }
          />
          {cash < severance ? (
            <span className="file-note">
              {fillMessage(copy.releaseShort, { gap: shortMoney(severance - cash, locale) })}
            </span>
          ) : (
            <AskFirst
              label={release}
              subject={p.name}
              variant="outline"
              disabled={locked}
              question={fillMessage(words.sureRelease, { player: p.name })}
              detail={fillMessage(copy.releaseOut, { fee: money(severance), wage })}
              yes={release}
              no={words.keep}
              onYes={() =>
                change(career, {
                  apply: (now) => releasePlayer(now, p.id),
                  refused: words.refused,
                  done: fillMessage(copy.left, { player: p.name }),
                  focus: PANEL,
                })
              }
            />
          )}
        </div>
      </>
    );
  };

  return (
    <details id={PANEL} className="file-more money-anchor" open={cutting}>
      <summary>
        <span className="min-w-0 flex-1">
          <strong>{copy.own}</strong>
          <small>{fillMessage(copy.ownHint, { n: players.length })}</small>
        </span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <p className="file-note mb-4">
        {players.length > MINIMUM_SQUAD ? words.outHint : copy.minimum}
      </p>
      <ChoiceGroup
        compact
        className="mb-4 max-w-md"
        label={copy.order}
        value={order}
        options={[
          { value: "ovr", title: copy.byLevel },
          { value: "wage", title: copy.byWage },
        ]}
        onChange={setOrder}
      />
      <div className="file-folds">
        {players.slice(0, all ? undefined : SHOWN).map((p) => {
          const onLoan = loanNote(p, lang);
          return (
            <details key={p.id} name="leave">
              <summary>
                <span className="min-w-0 flex-1">
                  <strong>{p.name}</strong>
                  <small>
                    {fillMessage(copy.ownRow, {
                      pos: words[p.pos.toLowerCase() as "gk" | "df" | "mf" | "fw"],
                      n: p.ovr,
                      wage: formatWage(p.wage, locale),
                    })}
                  </small>
                </span>
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <div className="text-sm">
                {onLoan ? (
                  <p>{onLoan}</p>
                ) : !keepsGoalkeeper(career, p.id) ? (
                  <p>{copy.lastKeeper}</p>
                ) : players.length > MINIMUM_SQUAD ? (
                  leaving(p)
                ) : (
                  <p>{copy.minimum}</p>
                )}
              </div>
            </details>
          );
        })}
      </div>
      {all || players.length <= SHOWN ? null : (
        <Button type="button" variant="outline" className="mt-4" onClick={() => setAll(true)}>
          {fillMessage(words.showAll, { n: players.length })}
        </Button>
      )}
    </details>
  );
}
