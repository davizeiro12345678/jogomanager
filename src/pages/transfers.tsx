import { useEffect, useState } from "react";

import { GameShell } from "@/components/game/GameShell";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { freeCash, weakestSector } from "@/components/game/market/market-compare";
import { forgetWish, marketWish } from "@/components/game/market/market-filters";
import { MarketSearch } from "@/components/game/market/MarketSearch";
import { shortMoney, weekOf } from "@/components/game/market/money-week";
import { NegotiationDialog } from "@/components/game/market/NegotiationDialog";
import { OfferList } from "@/components/game/market/OfferList";
import { SellPanel } from "@/components/game/market/SellPanel";
import { NoClub } from "@/components/game/NoClub";
import { NoCareer } from "@/components/game/screen-kit";
import { ChangingNumber } from "@/components/ui/changing-number";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney, wageBill } from "@/game/economy";
import { type RealTarget, windowOpen } from "@/game/realMarket";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { marketCompareMessages } from "@/i18n/market-compare-messages";
import { marketMessages } from "@/i18n/market-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";
import "@/components/game/market/money-pages.css";

/** The window opens again in this round, or not before next season (null). */
const nextWindow = (career: CareerState) =>
  career.round < 19 && career.fixtures.some((fixture) => fixture.round >= 19) ? 19 : null;

/** Offers wait for an answer first; then who may arrive, then who may leave. */
export function TransfersPage() {
  const { career: ready, settling, update, saving, isLoading } = useCareer();
  const { lang } = useT();
  const words = marketMessages(lang);
  const copy = marketCompareMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [target, setTarget] = useState<RealTarget | null>(null);
  // Each deal saves the career; the page stays in place while it lands.
  const career = ready ?? settling;
  const shown = Boolean(career);
  useEffect(() => {
    // Another page sent the player to one part of this one.
    const wish = shown ? marketWish() : null;
    if (!wish) return;
    forgetWish();
    document
      .getElementById(wish.kind === "search" ? "market-search" : "market-own")
      ?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [shown]);
  if (!career) return <NoCareer loading={isLoading} />;
  // What he would change here belongs to a team this coach no longer has.
  if (career.sacked)
    return (
      <GameShell career={career}>
        <NoClub />
      </GameShell>
    );

  const locked = saving || !ready;
  const money = (value: number) => formatMoney(value, 1, locale);
  const squad = Object.values(career.players).filter((p) => p.clubId === career.clubId);
  const offers = career.offers.filter((o) => career.players[o.playerId] && CLUBS[o.clubId]);
  const free = freeCash(career);
  const { wageRatio } = weekOf(career, true);
  const weakest = weakestSector(career);
  const open = windowOpen(career);
  const reopens = nextWindow(career);

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header id="market-head" className="file-head">
          <h1>{words.title}</h1>
          <p>
            {offers.length
              ? fillMessage(offers.length === 1 ? copy.waitingOne : copy.waiting, {
                  n: offers.length,
                })
              : copy.noOffers}
          </p>
        </header>

        <div className="file-stack">
          {offers.length ? (
            <OfferList career={career} offers={offers} locked={locked} update={update} />
          ) : null}

          <div className="file-ledger">
            <LedgerEntry
              label={copy.cash}
              value={<ChangingNumber value={career.finances.budget} format={money} />}
              hint={fillMessage(free >= 0 ? copy.free : copy.notFree, {
                fee: shortMoney(free, locale),
              })}
            />
            <LedgerEntry
              label={copy.wages}
              value={formatMoney(wageBill(squad) / 1000, 1, locale)}
              tone={wageRatio > 1 ? "bad" : undefined}
              hint={fillMessage(copy.wagesHint, { n: Math.round(wageRatio * 100) })}
            />
            <LedgerEntry
              label={copy.window}
              value={open ? copy.open : copy.closed}
              hint={
                open
                  ? fillMessage(copy.openHint, { n: career.round <= 4 ? 4 : 22 })
                  : reopens
                    ? fillMessage(copy.shutHint, { n: reopens })
                    : copy.shutLongHint
              }
            />
            {weakest ? (
              <LedgerEntry
                label={copy.weakest}
                value={weakest.level}
                note={words[weakest.pos.toLowerCase() as "gk" | "df" | "mf" | "fw"]}
                hint={fillMessage(copy.weakestHint, { n: weakest.team })}
              />
            ) : null}
          </div>

          <MarketSearch
            career={career}
            opensIn={
              open ? null : reopens ? fillMessage(copy.shutNote, { n: reopens }) : copy.shutLongNote
            }
            onPick={setTarget}
          />
          <SellPanel career={career} locked={locked} update={update} />
        </div>
      </div>

      {target ? (
        <NegotiationDialog
          key={target.id}
          target={target}
          career={career}
          update={update}
          onClose={() => setTarget(null)}
        />
      ) : null}
    </GameShell>
  );
}
