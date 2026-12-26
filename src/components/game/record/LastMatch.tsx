import { useId } from "react";

import { Crest } from "@/components/game/Crest";
import { FormPips } from "@/components/game/FormPips";
import { RESULT_TONE, resultLetter, useResultWords } from "@/components/game/result-words";
import { toneClass } from "@/components/ui/hud-tone";
import { CLUBS } from "@/game/data/leagues";
import type { CareerState, MatchLogEntry } from "@/game/types";
import { fillMessage, fixedDecimals } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { seasonResultsMessages } from "@/i18n/season-results-messages";
import "@/components/game/record-pages.css";

/** The match everybody is still talking about, and the four before it. */
export function LastMatch({
  career,
  matches,
}: {
  career: CareerState;
  /** Newest first; there is at least one. */
  matches: readonly [MatchLogEntry, ...MatchLogEntry[]];
}) {
  const { lang } = useT();
  const words = seasonResultsMessages(lang);
  const results = useResultWords();
  const id = useId();
  const [match] = matches;
  const letter = resultLetter(match);
  const name = (pid: string) => career.players[pid]?.name ?? words.gone;
  const played = match.players ?? [];
  const scorers = played.filter((p) => p.goals > 0);
  const best = played.reduce(
    (top, p) => (p.minutes > 0 && p.rating > (top?.rating ?? 0) ? p : top),
    undefined as (typeof played)[number] | undefined,
  );
  const side = (clubId: string) => {
    const club = CLUBS[clubId];
    return (
      <span className="last-match-side">
        {club ? <Crest club={club} size={48} detail="simple" /> : null}
        <strong>{club?.name ?? "—"}</strong>
      </span>
    );
  };

  return (
    <section
      className={`file-decision last-match ${toneClass[RESULT_TONE[letter]]}`}
      aria-labelledby={id}
    >
      <div>
        <h2 id={id}>{words.last}</h2>
        <p>
          {[
            match.season === career.season ? "" : fillMessage(results.season, { n: match.season }),
            fillMessage(results.round, { n: match.round }),
            match.comp === "Liga" ? results.league : match.comp,
            match.home ? results.home : results.away,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        <div className="last-match-score">
          {side(match.home ? career.clubId : match.opponentId)}
          <span>
            <strong>{match.home ? `${match.gf}–${match.ga}` : `${match.ga}–${match.gf}`}</strong>
            <span className="file-tag">{results[letter]}</span>
          </span>
          {side(match.home ? match.opponentId : career.clubId)}
        </div>
        <p>
          {!played.length
            ? words.noSheet
            : scorers.length
              ? fillMessage(words.scorers, {
                  list: scorers
                    .map((p) => (p.goals > 1 ? `${name(p.pid)} (${p.goals})` : name(p.pid)))
                    .join(", "),
                })
              : words.noGoals}
        </p>
        {best ? (
          <p>
            {fillMessage(words.best, {
              name: name(best.pid),
              n: fixedDecimals(best.rating, 1, lang),
            })}
          </p>
        ) : null}
      </div>
      <div className="last-match-form">
        <p>{words.form}</p>
        <FormPips label={words.form} form={matches.slice(0, 5).reverse().map(resultLetter)} />
      </div>
    </section>
  );
}
