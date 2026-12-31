import { Crest } from "@/components/game/Crest";
import { RESULT_TONE, resultLetter, useResultWords } from "@/components/game/result-words";
import { toneClass } from "@/components/ui/hud-tone";
import { CLUBS } from "@/game/data/leagues";
import type { MatchLogEntry } from "@/game/types";
import { fillMessage } from "@/i18n/feature-messages";

type Played = Pick<MatchLogEntry, "round" | "home" | "opponentId" | "gf" | "ga"> &
  Partial<Pick<MatchLogEntry, "season" | "comp">>;

/** One match of the user's club, inside a row: the rival, where, and the score. */
export function MatchResult({
  match,
  now,
}: {
  match: Played;
  /** The season being played goes without saying. */
  now: number;
}) {
  const words = useResultWords();
  const rival = CLUBS[match.opponentId];
  const letter = resultLetter(match);
  return (
    <>
      {rival ? <Crest club={rival} size={32} detail="simple" /> : null}
      <span className="min-w-0 flex-1">
        <strong>{rival?.name ?? match.opponentId}</strong>
        <small>
          {[
            match.season && match.season !== now && fillMessage(words.season, { n: match.season }),
            fillMessage(words.round, { n: match.round }),
            match.comp === "Liga" ? words.league : match.comp,
            match.home ? words.home : words.away,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </span>
      <span className={`file-score ${toneClass[RESULT_TONE[letter]]}`}>
        <strong>
          {match.gf}–{match.ga}
        </strong>
        <small>{words[letter]}</small>
      </span>
    </>
  );
}
