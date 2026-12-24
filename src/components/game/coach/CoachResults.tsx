import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { FormPips } from "@/components/game/FormPips";
import { MatchResult } from "@/components/game/MatchResult";
import { type FormLetter, resultLetter, useResultWords } from "@/components/game/result-words";
import { StatePanel } from "@/components/ui/content-state";
import { coachResults } from "@/game/coach-office";
import type { CareerState, MatchLogEntry } from "@/game/types";
import { coachMessages } from "@/i18n/coach-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

export function CoachResults({ career }: { career: CareerState }) {
  const words = coachMessages(useT().lang);
  const resultWords = useResultWords();
  const [competition, setCompetition] = useState("");
  const results = coachResults(career);
  const competitions = [...new Set(results.map((result) => result.comp))];
  const visible = competition ? results.filter((r) => r.comp === competition) : results;
  const letters = visible.map(resultLetter);
  const count = (wanted: FormLetter) => letters.filter((one) => one === wanted).length;
  const sum = (read: (result: MatchLogEntry) => number) =>
    visible.reduce((total, result) => total + read(result), 0);

  return (
    <section id="coach-results" className="coach-office-band" aria-labelledby="coach-results-title">
      <div className="coach-section-heading">
        <h2 id="coach-results-title">{words.results}</h2>
        <Link to="/history" className="file-card-link">
          {words.history} <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <p className="file-note">
        {fillMessage(words.record, {
          titles: career.trophies.length,
          seasons: career.history.length,
        })}
      </p>
      {results.length ? (
        <>
          {competitions.length > 1 ? (
            <ChoiceGroup
              compact
              className="mt-4"
              label={words.comp}
              options={["", ...competitions].map((comp) => ({
                value: comp,
                title: comp === "Liga" ? resultWords.league : comp || words.all,
              }))}
              value={competition}
              onChange={setCompetition}
            />
          ) : null}
          <dl className="coach-results-summary">
            <div>
              <dt>{words.games}</dt>
              <dd>{visible.length}</dd>
            </div>
            <div>
              <dt>{words.wdl}</dt>
              <dd>
                {count("V")}–{count("E")}–{count("D")}
              </dd>
            </div>
            <div>
              <dt>{words.goals}</dt>
              <dd>
                {sum((r) => r.gf)}–{sum((r) => r.ga)}
              </dd>
            </div>
            <div>
              <dt>{words.last}</dt>
              <dd>
                <FormPips form={letters.slice(0, 5).reverse()} label={words.last} />
              </dd>
            </div>
          </dl>
          <ol className="file-rows">
            {visible.map((result, index) => (
              <li key={`${result.season}-${result.round}-${result.comp}-${index}`}>
                <MatchResult match={result} now={career.season} />
              </li>
            ))}
          </ol>
        </>
      ) : (
        <StatePanel state={{ kind: "empty", title: words.none, hint: words.noneHint }} />
      )}
    </section>
  );
}
