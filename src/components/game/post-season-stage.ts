import { formatFor } from "@/game/competition-format";
import type { CompetitionMessages } from "@/i18n/competition-messages";
import { fillMessage } from "@/i18n/feature-messages";

/** What people call a knock-out stage: how many clubs are left in it, until the quarter-finals. */
export function postSeasonStage(words: CompetitionMessages, leagueId: string, stage: string) {
  if (stage === "d-po") return words.accessPlayoff;
  const step = formatFor(leagueId)?.steps.findIndex((ids) => ids.includes(stage)) ?? 0;
  return words.stages.split("|")[step - 2] ?? fillMessage(words.stageOf, { n: 64 / 2 ** step });
}
