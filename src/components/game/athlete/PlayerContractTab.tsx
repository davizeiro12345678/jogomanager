import { useRef, useState } from "react";

import { AskFirst } from "@/components/game/AskFirst";
import { Crest } from "@/components/game/Crest";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/content-state";
import { CLUBS } from "@/game/data/leagues";
import {
  acceptOffer,
  declineOffer,
  MAX_OFFER_NEGOTIATIONS,
  negotiateOffer,
  retire,
} from "@/game/player-career/engine";
import type { PlayerCareerState } from "@/game/player-career/types";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { Facts } from "./PlayerStats";

export function ContractTab({
  state,
  commit,
}: {
  state: PlayerCareerState;
  commit: (s: PlayerCareerState) => void;
}) {
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  const [answer, setAnswer] = useState<"improved" | "walked" | null>(null);
  const block = useRef<HTMLElement>(null);
  const offers = useRef<HTMLElement>(null);
  /** The answered row leaves with its buttons; the list keeps the keyboard. */
  const settle = (next: PlayerCareerState, reply: typeof answer = null) => {
    if (next.offers.length < state.offers.length) offers.current?.focus();
    setAnswer(reply);
    commit(next);
  };
  const numbers = featureMessageLanguage(lang);
  const money = (value: number) =>
    value.toLocaleString(numbers, { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const { contract } = state;
  return (
    <div className="athlete-columns">
      <section ref={block} tabIndex={-1} className="athlete-block">
        <h2>{text.contract}</h2>
        <p>{CLUBS[contract.clubId]?.name}</p>
        <Facts
          rows={[
            [text.salary, money(contract.salary)],
            [text.goalBonus, money(contract.goalBonus)],
            [text.until, contract.untilSeason],
            [text.clause, money(contract.releaseClause)],
            [text.money, money(state.money)],
            [text.followers, state.followers.toLocaleString(numbers)],
            [text.reputation, Math.round(state.reputation)],
          ]}
        />
        {!state.retired && state.age >= 30 ? (
          <AskFirst
            label={text.retire}
            question={text.retireAsk}
            yes={text.retireYes}
            no={text.cancel}
            onYes={() => {
              // The button leaves with the choice; the contract keeps the keyboard.
              block.current?.focus();
              commit(retire(state));
            }}
          />
        ) : null}
      </section>
      <section ref={offers} tabIndex={-1} className="athlete-block">
        <h2>{text.offers}</h2>
        <p role="status">{answer ? text[answer] : null}</p>
        {state.offers.length ? (
          <ul className="athlete-list">
            {state.offers.map((offer) => {
              const club = CLUBS[offer.clubId];
              const rounds = offer.negotiationRounds ?? 0;
              return (
                <li key={offer.id}>
                  {club ? <Crest club={club} size={40} /> : null}
                  <div>
                    <strong>{club?.name ?? offer.clubId}</strong>
                    <Facts
                      rows={[
                        [
                          offer.loan ? text.loan : text.transfer,
                          fillMessage(text.seasons, { n: offer.years }),
                        ],
                        [text.salary, money(offer.salary)],
                        ...(club
                          ? [
                              [
                                text.club,
                                fillMessage(text.clubLevel, { n: club.strength }),
                              ] as const,
                            ]
                          : []),
                      ]}
                    />
                    <p className="athlete-note">
                      {fillMessage(text.rounds, { n: rounds, max: MAX_OFFER_NEGOTIATIONS })}
                    </p>
                    <div className="athlete-row">
                      <Button onClick={() => settle(acceptOffer(state, offer.id))}>
                        {text.accept}
                      </Button>
                      <Button
                        variant="outline"
                        disabled={rounds >= MAX_OFFER_NEGOTIATIONS}
                        onClick={() => {
                          const result = negotiateOffer(state, offer.id);
                          settle(result.state, result.accepted ? "improved" : "walked");
                        }}
                      >
                        {text.ask}
                      </Button>
                      <Button variant="ghost" onClick={() => settle(declineOffer(state, offer.id))}>
                        {text.decline}
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title={text.noOffers} hint={text.noOffersHint} />
        )}
      </section>
    </div>
  );
}
