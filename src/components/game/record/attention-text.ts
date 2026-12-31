import { shortMoney } from "@/components/game/market/money-week";
import { CLUBS } from "@/game/data/leagues";
import { formatMoney } from "@/game/economy";
import type { CareerState, Player } from "@/game/types";
import { clubAttentionMessages } from "@/i18n/club-attention-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import type { Attention } from "./club-attention";

const NAMES = 3;

export interface AttentionText {
  title: string;
  body: string;
  /** Where it is solved. */
  to: "/finances" | "/board" | "/transfers" | "/squad";
  does: string;
}

/** What each matter says, with its own figures, and the page that solves it. */
export function attentionText(item: Attention, career: CareerState, lang: Lang): AttentionText {
  const words = clubAttentionMessages(lang);
  const locale = featureMessageLanguage(lang);
  const money = (value: number) => formatMoney(value, 1, locale);
  const list = (players: readonly Player[], say: (player: Player) => string = (p) => p.name) => {
    const names = players.slice(0, NAMES).map(say).join(", ");
    const more = players.length - NAMES;
    return more > 0 ? fillMessage(words.more, { names, n: more }) : `${names}.`;
  };

  switch (item.kind) {
    case "money": {
      const { net, wageRatio } = item.week;
      const figures = { net: shortMoney(net, locale), p: Math.round(wageRatio * 100) };
      const { budget } = career.finances;
      const short = net < 0 || budget < 0 || item.endsIn !== null;
      return {
        title: short ? words.moneyShort : words.moneyHeavy,
        body: [
          fillMessage(net < 0 ? words.moneyLoss : words.moneyLeft, figures),
          budget < 0
            ? fillMessage(words.moneyRed, { cash: money(budget) })
            : item.endsIn === null
              ? ""
              : fillMessage(words.moneyEnds, { n: item.endsIn }),
        ]
          .filter(Boolean)
          .join(" "),
        to: "/finances",
        does: words.moneyDo,
      };
    }
    case "board":
      return {
        title: item.tone === "bad" ? words.boardEnd : words.boardLow,
        body: fillMessage(words.boardWhy, {
          a: Math.round(career.approval),
          b: Math.round(career.pressure),
        }),
        to: "/board",
        does: words.boardDo,
      };
    case "offers": {
      const [first] = item.offers;
      return {
        title: fillMessage(words.offersTitle, { n: item.offers.length }),
        body: first
          ? fillMessage(words.offersWhy, {
              club: CLUBS[first.clubId]?.name ?? "—",
              fee: money(first.amount),
              player: career.players[first.playerId]?.name ?? "—",
              round: first.expiresRound,
            })
          : "",
        to: "/transfers",
        does: words.offersDo,
      };
    }
    case "unhappy":
      return {
        title: fillMessage(words.unhappyTitle, { n: item.players.length }),
        body: list(item.players),
        to: "/squad",
        does: words.unhappyDo,
      };
    case "absent":
      return {
        title: fillMessage(words.absentTitle, { n: item.players.length }),
        body: list(item.players, (p) =>
          p.injuryWeeks > 0
            ? fillMessage(words.injured, { name: p.name, n: p.injuryWeeks })
            : fillMessage(words.suspended, { name: p.name }),
        ),
        to: "/squad",
        does: words.absentDo,
      };
    case "contracts":
      return {
        title: fillMessage(words.contractsTitle, { n: item.players.length }),
        body: list(item.players),
        to: "/squad",
        does: words.contractsDo,
      };
  }
}
