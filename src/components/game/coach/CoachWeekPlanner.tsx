import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";

import { ChoiceGroup } from "@/components/game/ChoiceGroup";
import { Alert, AlertContent } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { coachDecision } from "@/game/coach-decisions";
import { suggestedWeekAction, summarizeCoachSquad } from "@/game/coach-office";
import { applyWeekAction, WEEK_ACTIONS, type WeekActionId } from "@/game/season-mode";
import type { CareerState } from "@/game/types";
import { coachMessages, weekActionWords } from "@/i18n/coach-messages";
import { coachWeekMessages } from "@/i18n/coach-week-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

/** The figure `suggestedWeekAction` looked at, for the sentence that explains it. */
const reason = (
  action: WeekActionId,
  summary: ReturnType<typeof summarizeCoachSquad>,
  pressure: number,
) =>
  Math.round(
    action === "descanso" ? summary.condition : action === "conversa" ? summary.morale : pressure,
  );

/**
 * The advised focus arrives chosen. What it does and the button that plays the
 * round share one bar: at the top of the week on a computer, held above the
 * bottom menu on a phone (coach-office.css), so neither is ever out of reach.
 */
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
  const week = coachWeekMessages(lang);
  const locale = featureMessageLanguage(lang);
  const summary = useMemo(() => summarizeCoachSquad(career), [career]);
  const suggestion = suggestedWeekAction(summary, career.pressure);
  const [selected, setSelected] = useState<WeekActionId>(suggestion);
  const effects = useMemo(() => {
    const prepared = applyWeekAction(career, selected);
    const next = summarizeCoachSquad(prepared);
    return [
      ["dMorale", summary.morale, next.morale],
      ["dCondition", summary.condition, next.condition],
      ["dForm", summary.form, next.form],
      ["dPressure", career.pressure, prepared.pressure],
    ] as const;
  }, [career, selected, summary]);
  // Only one solid button at a time: while the desk waits for an answer, its
  // own button is the main one. Moving on without answering stays allowed.
  const deskWaits = useMemo(() => coachDecision(career) !== null, [career]);
  const why = `why_${suggestion}`;

  const title = (
    // The page sends the keyboard here when a new week begins.
    <h2 id="coach-week" tabIndex={-1}>
      {words.week}
    </h2>
  );
  if (career.sacked)
    return (
      <section className="coach-week coach-week-over" aria-labelledby="coach-week">
        {title}
        <p role="status">{words.sacked}</p>
        <Link to="/board" className={buttonVariants()}>
          {words.board} <ArrowRight aria-hidden="true" />
        </Link>
      </section>
    );
  const [chosen] = weekActionWords(
    WEEK_ACTIONS.find(({ id }) => id === selected)!,
    locale,
  );
  return (
    <section className="coach-week" aria-labelledby="coach-week" aria-busy={busy}>
      {title}
      {why in week ? (
        <p className="file-note">
          {fillMessage(week[why as keyof typeof week], {
            n: reason(suggestion, summary, career.pressure),
          })}
        </p>
      ) : null}
      <div className="coach-week-plan">
        <div className="coach-week-chosen" aria-live="polite">
          <p>
            <small>{week.chosen}</small>
            <strong>{chosen}</strong>
          </p>
          <dl>
            {effects.map(([key, from, to]) => {
              const [a, b] = [Math.round(from), Math.round(to)];
              return (
                <div key={key}>
                  <dt>{words[key]}</dt>
                  <dd>
                    {b > a ? "+" : ""}
                    {b - a}
                    <small>{fillMessage(week.fromTo, { a, b })}</small>
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
        <Button
          type="button"
          size="lg"
          variant={deskWaits ? "outline" : "default"}
          loading={busy}
          onClick={() => onRun(selected)}
        >
          {busy ? words.running : week.advance}
        </Button>
      </div>
      {error ? (
        <Alert variant="destructive">
          <AlertContent>{error}</AlertContent>
        </Alert>
      ) : null}
      <ChoiceGroup
        label={words.focus}
        options={WEEK_ACTIONS.map((item) => {
          const [name, hint] = weekActionWords(item, locale);
          return {
            value: item.id,
            title:
              suggestion === item.id ? (
                <strong>
                  {name} <b className="file-tag">{week.advised}</b>
                </strong>
              ) : (
                name
              ),
            hint,
          };
        })}
        value={selected}
        onChange={setSelected}
        locked={busy}
      />
      <p className="file-note">
        {week.pressureNote} {words.effectHint}
      </p>
      {busy ? (
        <p role="status" className="sr-only">
          {words.running}
        </p>
      ) : null}
    </section>
  );
}
