import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { MatchResult } from "@/components/game/MatchResult";
import { useResultWords } from "@/components/game/result-words";
import { SectionCard } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { NativeSelect } from "@/components/ui/native-select";
import type { CareerState, MatchLogEntry } from "@/game/types";
import { fillMessage, fixedDecimals } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { recordMessages } from "@/i18n/record-messages";
import { seasonResultsMessages } from "@/i18n/season-results-messages";

import "@/components/game/record-pages.css";

const FIRST = 10;
const ALL = "";

/** Every match of a season, newest first; each one opens to say who decided it. */
export function SeasonMatches({
  career,
  matches,
}: {
  career: CareerState;
  matches: readonly MatchLogEntry[];
}) {
  const { lang } = useT();
  const words = seasonResultsMessages(lang);
  const results = useResultWords();
  const seasons = [...new Set(matches.map((m) => m.season))];
  const [season, setSeason] = useState(seasons[0] ?? career.season);
  const [comp, setComp] = useState(ALL);
  const [whole, setWhole] = useState(false);
  const played = matches.filter((m) => m.season === season);
  const comps = [...new Set(played.map((m) => m.comp))];
  const found = comp === ALL ? played : played.filter((m) => m.comp === comp);
  const shown = whole ? found : found.slice(0, FIRST);

  return (
    <SectionCard title={words.games}>
      {seasons.length > 1 ? (
        <Field label={words.season} className="mb-4 max-w-xs">
          <NativeSelect
            value={season}
            onChange={(event) => {
              setSeason(Number(event.target.value));
              // The competition chosen may not exist in the other season.
              setComp(ALL);
              setWhole(false);
            }}
          >
            {seasons.map((n) => (
              <option key={n} value={n}>
                {fillMessage(results.season, { n })}
              </option>
            ))}
          </NativeSelect>
        </Field>
      ) : null}
      {comps.length > 1 ? (
        <ChoiceGroup
          compact
          className="mb-4"
          label={words.comp}
          value={comp}
          onChange={(next) => {
            setComp(next);
            setWhole(false);
          }}
          options={[
            { value: ALL, title: words.all },
            ...comps.map((name) => ({
              value: name,
              title: name === "Liga" ? results.league : name,
            })),
          ]}
        />
      ) : null}
      <div className="file-folds">
        {shown.map((match) => (
          <details
            key={`${match.season}-${match.round}-${match.comp}-${match.opponentId}`}
            name="match"
          >
            <summary>
              <MatchResult match={match} now={season} />
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <MatchSheet career={career} match={match} />
          </details>
        ))}
      </div>
      {found.length > shown.length ? (
        <Button type="button" variant="outline" className="mt-4" onClick={() => setWhole(true)}>
          {fillMessage(words.rest, { n: found.length - shown.length })}
        </Button>
      ) : null}
    </SectionCard>
  );
}

function MatchSheet({ career, match }: { career: CareerState; match: MatchLogEntry }) {
  const { lang } = useT();
  const words = recordMessages(lang);
  const own = seasonResultsMessages(lang);
  // Old saves kept the score only.
  const players = match.players ?? [];
  if (!players.length) return <p className="file-note">{own.noSheet}</p>;
  const amount = (n: number, one: string, many: string) =>
    n ? (n === 1 ? one : fillMessage(many, { n })) : "";
  const decided = players.filter((p) => p.goals > 0 || p.assists > 0);
  const best = players.reduce((top, p) => (p.minutes > 0 && p.rating > top.rating ? p : top));
  const rows = decided.includes(best) || !(best.minutes > 0) ? decided : [...decided, best];
  return (
    <ul className="file-note">
      {decided.length ? null : <li>{words.nobody}</li>}
      {rows.map((p) => (
        <li key={p.pid}>
          {decided.includes(p)
            ? [
                career.players[p.pid]?.name ?? own.gone,
                amount(p.goals, words.goalOne, words.goalMany),
                amount(p.assists, words.assistOne, words.assistMany),
                fillMessage(words.rating, { n: fixedDecimals(p.rating, 1, lang) }),
              ]
                .filter(Boolean)
                .join(" · ")
            : fillMessage(own.best, {
                name: career.players[p.pid]?.name ?? own.gone,
                n: fixedDecimals(p.rating, 1, lang),
              })}
        </li>
      ))}
    </ul>
  );
}
