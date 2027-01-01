import { AskFirst } from "@/components/game/AskFirst";
import { useCareerChange } from "@/components/game/career-change";
import { Crest } from "@/components/game/Crest";
import { loanNote } from "@/components/game/loan-note";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { toneClass } from "@/components/ui/hud-tone";
import { useListMotion } from "@/components/ui/use-list-motion";
import { keepsGoalkeeper } from "@/game/career-departure";
import { acceptOffer, rejectOffer } from "@/game/career";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import type { CareerState, TransferOffer } from "@/game/types";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { marketCompareMessages } from "@/i18n/market-compare-messages";
import { marketMessages } from "@/i18n/market-messages";
import { useT } from "@/i18n/provider";
import { type OfferReading, readOffer } from "./market-compare";

const toneOf = (percent: number) => (percent >= 0 ? "good" : percent > -15 ? "warn" : "bad");

/** What each club pays, what the player is worth and what the team loses with him. */
export function OfferList({
  career,
  offers,
  locked,
  update,
}: {
  career: CareerState;
  offers: TransferOffer[];
  locked: boolean;
  update: (next: CareerState) => boolean;
}) {
  const { lang } = useT();
  const words = marketMessages(lang);
  const copy = marketCompareMessages(lang);
  const locale = featureMessageLanguage(lang);
  const rows = useListMotion<HTMLUListElement>();
  const change = useCareerChange(update);
  const money = (value: number) => formatMoney(value, 1, locale);
  // The answered row leaves. With it goes the whole card when it was the last one.
  const focus = offers.length > 1 ? "market-offers" : "market-head";
  // Sales nobody can make go last; the rest by what they pay for the player's worth.
  const rank = ({ sale }: { sale: OfferReading }) =>
    sale.allowed ? (sale.percent ?? 0) : Number.NEGATIVE_INFINITY;
  const read = offers
    .map((offer) => ({ offer, sale: readOffer(career, offer) }))
    .sort((a, b) => (rank(a) === rank(b) ? 0 : rank(b) - rank(a)));
  // Only a price that covers his worth deserves to be the button that stands out.
  const [best] = read;
  const first = best && rank(best) >= 0 ? best.offer.id : null;
  const losses = new Set(read.map(({ sale }) => sale.moraleLost));
  const [shared = 0] = losses.size === 1 ? losses : [];

  const heirLine = ({ starter, heir, player }: OfferReading) => {
    if (!starter) return copy.bench;
    if (!heir) return copy.noHeir;
    const d = heir.ovr - player.ovr;
    return fillMessage(d < 0 ? copy.heirLess : d > 0 ? copy.heirMore : copy.heirSame, {
      name: heir.name,
      n: heir.ovr,
      d: Math.abs(d),
    });
  };

  return (
    <SectionCard id="market-offers" title={words.offers}>
      {read.length > 1 || shared > 0 ? (
        <p className="file-note mb-4">
          {read.length > 1 ? copy.bestFirst : null}{" "}
          {shared > 0 ? fillMessage(copy.refusingAll, { n: shared }) : null}
        </p>
      ) : null}
      <ul ref={rows} className="file-rows">
        {read.map(({ offer, sale }) => {
          const { player, percent } = sale;
          const club = CLUBS[offer.clubId]!;
          const fee = money(offer.amount);
          const onLoan = loanNote(player, lang);
          return (
            <li key={offer.id} className="money-row">
              <Crest club={club} size={32} detail="simple" />
              <div>
                <strong>
                  {fillMessage(words.offer, { club: club.name, player: player.name })}
                </strong>
                <small>
                  {fillMessage(copy.who, {
                    pos: words[player.pos.toLowerCase() as "gk" | "df" | "mf" | "fw"],
                    ovr: player.ovr,
                    role: sale.starter ? copy.starter : copy.reserve,
                  })}
                </small>
                {sale.allowed ? <small>{heirLine(sale)}</small> : null}
              </div>
              <div className="money-facts">
                <span className="money-figure">{fee}</span>
                {percent === null ? null : (
                  <small className={`money-tone ${toneClass[toneOf(percent)]}`}>
                    {fillMessage(percent < 0 ? copy.below : percent > 0 ? copy.above : copy.even, {
                      n: Math.abs(percent),
                      value: money(player.value),
                    })}
                  </small>
                )}
                <small>
                  {fillMessage(copy.until, { n: offer.expiresRound })}{" "}
                  {!shared && sale.moraleLost > 0
                    ? fillMessage(copy.refusing, { n: sale.moraleLost })
                    : null}
                </small>
                {onLoan || !sale.allowed ? (
                  <small>
                    {onLoan ??
                      (keepsGoalkeeper(career, player.id) ? copy.minimum : copy.lastKeeper)}
                  </small>
                ) : null}
              </div>
              <div className="money-actions">
                {sale.allowed ? (
                  <AskFirst
                    label={words.sell}
                    subject={player.name}
                    variant={offer.id === first ? "default" : "outline"}
                    disabled={locked}
                    question={fillMessage(words.sureSell, { player: player.name })}
                    detail={[
                      fillMessage(copy.offerIn, { fee, cash: money(sale.cashAfter) }),
                      sale.fansLost > 0 ? fillMessage(copy.fans, { n: sale.fansLost }) : "",
                      copy.noWay,
                    ].join(" ")}
                    yes={words.sell}
                    no={words.keep}
                    onYes={() =>
                      change(career, {
                        apply: (now) => acceptOffer(now, offer.id),
                        refused: words.refused,
                        done: fillMessage(copy.sold, { player: player.name, fee }),
                        focus,
                      })
                    }
                  />
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  disabled={locked}
                  onClick={() =>
                    change(career, {
                      apply: (now) => rejectOffer(now, offer.id),
                      refused: copy.gone,
                      focus,
                    })
                  }
                >
                  {words.refuse}
                  <span className="sr-only">: {player.name}</span>
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}
