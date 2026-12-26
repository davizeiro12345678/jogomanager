import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { suggestedWeekAction, summarizeCoachSquad } from "@/game/coach-office";
import { applyWeekAction, WEEK_ACTIONS, type WeekActionId } from "@/game/season-mode";
import type { CareerState } from "@/game/types";
import { coachMessages, weekActionWords } from "@/i18n/coach-messages";
import { featureMessageLanguage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

export function CoachWeekPlanner({
  career,
  busy,
  error,
  onRun,
}: {
  career: CareerState;
  busy: boolean;
  error: string;
  onRun: (action: WeekActionId) => void;
}) {
  const { lang } = useT();
  const words = coachMessages(lang);
  const locale = featureMessageLanguage(lang);
  const summary = useMemo(() => summarizeCoachSquad(career), [career]);
  const suggestion = suggestedWeekAction(summary, career.pressure);
  const [selected, setSelected] = useState<WeekActionId | null>(null);
  const actionId = selected ?? suggestion;
  const effects = useMemo(() => {
    const prepared = applyWeekAction(career, actionId);
    const next = summarizeCoachSquad(prepared);
    return [
      ["dMorale", next.morale - summary.morale],
      ["dCondition", next.condition - summary.condition],
      ["dForm", next.form - summary.form],
      ["dPressure", prepared.pressure - career.pressure],
    ] as const;
  }, [career, actionId, summary]);

  return (
    <section
      id="coach-week"
      className="coach-office-band"
      aria-labelledby="coach-week-title"
      aria-busy={busy}
    >
      <h2 id="coach-week-title">{words.week}</h2>
      <p className="file-note">{words.weekHint}</p>
      <ChoiceGroup
        className="mt-4"
        label={words.focus}
        options={WEEK_ACTIONS.map((item) => {
          const [title, hint] = weekActionWords(item, locale);
          return {
            value: item.id,
            title,
            hint: (
              <>
                {hint}
                {suggestion === item.id ? (
                  <span className="mt-1 text-primary">{words.advised}</span>
                ) : null}
              </>
            ),
          };
        })}
        value={actionId}
        onChange={setSelected}
        locked={busy || career.sacked}
      />
      <div className="coach-week-confirm">
        <div>
          <strong>{words.effect}</strong>
          <p className="file-note">{words.effectHint}</p>
          <dl className="coach-effect-list">
            {effects.map(([key, delta]) => (
              <div key={key}>
                <dt>{words[key]}</dt>
                <dd>
                  {delta > 0 ? "+" : ""}
                  {Math.round(delta)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <Button
          type="button"
          size="lg"
          loading={busy}
          disabled={career.sacked}
          onClick={() => onRun(actionId)}
        >
          {busy ? words.running : words.advance}
        </Button>
      </div>
      {career.sacked ? (
        <p role="status">
          {words.sacked}{" "}
          <Link to="/board" className="file-card-link">
            {words.board} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </p>
      ) : null}
      {busy ? (
        <p role="status" className="sr-only">
          {words.running}
        </p>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertContent>{error}</AlertContent>
        </Alert>
      ) : null}
    </section>
  );
}
