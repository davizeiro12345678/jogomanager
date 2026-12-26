import { CLUBS } from "@/game/data/leagues";
import type { Player } from "@/game/types";
import { careerScreenMessages } from "@/i18n/career-screen-messages";
import { fillMessage } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";

/**
 * A borrowed player goes back to his club when the season ends: he cannot be
 * sold, released or renewed. Says so in place of those buttons; null for anyone else.
 */
export function loanNote(player: Player, lang: Lang): string | null {
  if (!player.loan) return null;
  const words = careerScreenMessages(lang);
  const club = CLUBS[player.loan.clubId]?.name;
  return club ? fillMessage(words.onLoan, { club }) : words.onLoanSomewhere;
}
