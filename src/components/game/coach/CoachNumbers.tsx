import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useMemo } from "react";

import { LedgerEntry } from "@/components/game/LedgerEntry";
import { resultLetter } from "@/components/game/result-words";
import { toneFor } from "@/components/ui/hud-tone";
import { coachResults, type summarizeCoachSquad } from "@/game/coach-office";
import { seasonStanding } from "@/game/career-desk";
import type { CareerState } from "@/game/types";
import { coachWeekMessages } from "@/i18n/coach-week-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

/** Four figures and the way to the pages that keep them; nothing is repeated here. */
export function CoachNumbers({
  career,
  squad,
}: {
  career: CareerState;
  squad: ReturnType<typeof summarizeCoachSquad>;
}) {
  const words = coachWeekMessages(useT().lang);
  const standing = useMemo(() => seasonStanding(career), [career]);
  // Before the first match the table is only the alphabet.
  const position = standing.started ? standing.position : null;
  const last = coachResults(career).slice(0, 5).map(resultLetter);
  const count = (letter: string) => last.filter((one) => one === letter).length;
  const { onTarget } = standing;
  // Same limits as the board page, so one figure never has two verdicts.
  const trust = toneFor(career.approval, { good: 55, warn: 35 });
  const morale = toneFor(squad.morale);
  const say = (tone: ReturnType<typeof toneFor>) => (tone === "neutral" ? undefined : words[tone]);
  return (
    <section aria-labelledby="coach-numbers">
      <div className="file-heading">
        <h2 id="coach-numbers">{words.numbers}</h2>
        <Link to="/history" className="file-card-link">
          {words.history} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="file-ledger">
        <LedgerEntry
          to="/league"
          label={words.position}
          value={position ? fillMessage(words.place, { n: position }) : "—"}
          note={position ? (onTarget ? words.onTarget : words.offTarget) : undefined}
          tone={position ? (onTarget ? "good" : "warn") : undefined}
          hint={fillMessage(words.goal, { n: career.objective })}
        />
        <LedgerEntry
          to="/board"
          label={words.trust}
          value={`${Math.round(career.approval)}%`}
          note={say(trust)}
          tone={trust}
          hint={fillMessage(words.trustHint, { n: Math.round(career.pressure) })}
        />
        <LedgerEntry
          to="/squad"
          label={words.morale}
          value={`${Math.round(squad.morale)}%`}
          note={say(morale)}
          tone={morale}
          hint={fillMessage(words.moraleHint, { n: Math.round(squad.condition) })}
        />
        <LedgerEntry
          label={words.last}
          value={last.length ? `${count("V")}–${count("E")}–${count("D")}` : "—"}
          hint={last.length ? words.lastHint : words.noMatch}
        />
      </div>
    </section>
  );
}
