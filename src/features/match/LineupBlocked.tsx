import { Link } from "@tanstack/react-router";

import { buttonVariants } from "@/components/ui/button-variants";
import type { MatchEligibilityCode } from "@/game/match-eligibility";
import type { Player } from "@/game/types";
import { useT } from "@/i18n/context";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { lineupBlockedMessages } from "@/i18n/lineup-blocked-messages";

/** The match did not start: who is in the way, and where to change it. */
export function LineupBlocked({
  code,
  starters,
}: {
  code: MatchEligibilityCode;
  starters: readonly Player[];
}) {
  const { lang } = useT();
  const words = lineupBlockedMessages(lang);
  // The squad page swaps one starter for a reserve; a place left empty, or taken by
  // someone who cannot hold it, is filled by picking the whole eleven again.
  const swap = code === "injury" || code === "suspension";
  const out = starters.filter((player) => player.injuryWeeks > 0 || player.suspended);
  return (
    <main
      lang={featureMessageLanguage(lang)}
      dir="ltr"
      className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6"
    >
      <h1 className="font-display text-2xl">{words.title}</h1>
      <p role="alert" className="text-muted-foreground">
        {words[code]}
      </p>
      {out.length ? (
        <ul className="divide-y divide-border border-y border-border">
          {out.map((player) => (
            <li key={player.id} className="flex flex-wrap justify-between gap-x-4 py-3">
              <strong>{player.name}</strong>
              <span className="text-sm text-muted-foreground">
                {player.injuryWeeks > 0
                  ? player.injuryWeeks === 1
                    ? words.injuredOne
                    : fillMessage(words.injured, { n: player.injuryWeeks })
                  : words.suspended}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <Link
        to={swap ? "/squad" : "/tactics"}
        className={buttonVariants({ className: "self-start" })}
      >
        {swap ? words.fix : words.set}
      </Link>
    </main>
  );
}
