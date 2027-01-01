import type { MatchReadiness } from "@/game/career-desk";
import type { DashboardMessages } from "@/i18n/dashboard-messages";
import { fillMessage } from "@/i18n/feature-messages";

/** "Can I play now?" in one sentence, the same on the dashboard and before a match. */
export function verdictText(readiness: MatchReadiness, words: DashboardMessages) {
  const { verdict, out, tired, missing } = readiness;
  if (verdict === "ready") return words.ready;
  if (verdict === "keeper") return words.noKeeper;
  if (verdict === "short")
    return fillMessage(missing === 1 ? words.shortOne : words.shortMany, { n: missing });
  const players = verdict === "out" ? out : tired;
  const text =
    verdict === "out"
      ? players.length === 1
        ? words.outOne
        : words.outMany
      : players.length === 1
        ? words.tiredOne
        : words.tiredMany;
  return fillMessage(text, { n: players.length, names: players.map((p) => p.name).join(", ") });
}
