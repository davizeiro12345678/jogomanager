import { ChevronDown } from "lucide-react";
import { useState } from "react";

import type { CareerChangeRequest } from "@/components/game/ConfirmChange";
import { loanNote } from "@/components/game/loan-note";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney, formatWage } from "@/game/economy";
import { playerForDisplay } from "@/game/player-development";
import { bidFor, sellToClub } from "@/game/realMarket";
import { releasePlayer } from "@/game/transfers";
import type { CareerState } from "@/game/types";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { marketMessages } from "@/i18n/market-messages";
import { useT } from "@/i18n/provider";

const SHOWN = 8;

/** Your own squad, weakest first. A name opens what leaving would mean. */
export function SellPanel({
  career,
  locked,
  onLeave,
}: {
  career: CareerState;
  locked: boolean;
  onLeave: (request: CareerChangeRequest) => void;
}) {
  const { lang } = useT();
  const words = marketMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [all, setAll] = useState(false);
  const money = (value: number) => formatMoney(value, 1, locale);
  const players = Object.values(career.players)
    .filter((p) => p.clubId === career.clubId)
    .map((p) => playerForDisplay(p, career))
    .sort((a, b) => a.ovr - b.ovr);
  const buyers = Object.values(CLUBS)
    .filter((c) => c.id !== career.clubId)
    .sort((a, b) => b.strength - a.strength)
    .slice(0, 40);

  return (
    <SectionCard title={words.out}>
      <p className="file-note mb-3">{words.outHint}</p>
      <div className="file-folds">
        {players.slice(0, all ? undefined : SHOWN).map((p) => {
          const onLoan = loanNote(p, lang);
          const summary = (
            <span className="min-w-0 flex-1">
              <strong>{p.name}</strong>
              <small>
                {words[p.pos.toLowerCase() as "gk" | "df" | "mf" | "fw"]} ·{" "}
                {fillMessage(words.levelN, { n: Math.round(p.ovr) })}
              </small>
            </span>
          );
          if (onLoan)
            return (
              <details key={p.id} name="leave">
                <summary>
                  {summary}
                  <ChevronDown size={18} aria-hidden="true" />
                </summary>
                <p className="file-note">
                  {onLoan} · {words.wage}: {formatWage(p.wage, locale)}
                </p>
              </details>
            );
          const buyer = buyers[Math.abs(p.name.length * 7 + p.number) % buyers.length]!;
          const fee = bidFor(career, p, buyer.id);
          const severance = money(p.value * 0.2);
          const values = { player: p.name, club: buyer.name };
          return (
            <details key={p.id} name="leave">
              <summary>
                {summary}
                <span className="file-note">{money(fee)}</span>
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <p className="file-note">
                {fillMessage(words.buyer, { club: buyer.name, fee: money(fee) })} · {words.wage}:{" "}
                {formatWage(p.wage, locale)}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    onLeave({
                      keep: words.keep,
                      refused: words.refused,
                      title: fillMessage(words.sureSell, values),
                      text: fillMessage(words.sureSellText, { ...values, fee: money(fee) }),
                      action: words.sell,
                      apply: (now) => sellToClub(now, p.id, buyer.id, fee),
                    })
                  }
                >
                  {words.sell}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={locked}
                  onClick={() =>
                    onLeave({
                      keep: words.keep,
                      refused: words.refused,
                      title: fillMessage(words.sureRelease, values),
                      text: fillMessage(words.sureReleaseText, { fee: severance }),
                      action: fillMessage(words.release, { fee: severance }),
                      apply: (now) => releasePlayer(now, p.id),
                    })
                  }
                >
                  {fillMessage(words.release, { fee: severance })}
                </Button>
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
    </SectionCard>
  );
}
