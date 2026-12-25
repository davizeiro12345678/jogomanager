import { CheckCircle2 } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { applyCoachDecision, coachDecision, coachDecisionId } from "@/game/coach-decisions";
import type { CareerState } from "@/game/types";
import { coachMessages } from "@/i18n/coach-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

/**
 * The stories of the desk are written in Portuguese and go into the save, so
 * they keep that language, declared, whatever the page around them speaks.
 */
export function CoachDecisionDesk({
  career,
  busy,
  onCommit,
}: {
  career: CareerState;
  busy: boolean;
  onCommit: (career: CareerState) => void;
}) {
  const words = coachMessages(useT().lang);
  const groupId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const [selected, setSelected] = useState("");
  const event = coachDecision(career);
  const latest = career.world?.memories.find(({ id }) => id === coachDecisionId(career));
  const review = career.world?.memories.find(
    ({ id, clubId }) =>
      clubId === career.clubId && id.startsWith("coach-decision:") && id.endsWith(":review"),
  );
  const choice = event?.options.find(({ id }) => id === selected);
  return (
    <section
      className="coach-office-band coach-decisions"
      id="coach-decisions"
      aria-labelledby="coach-decisions-title"
    >
      <div className="coach-section-heading">
        <h2 id="coach-decisions-title" ref={heading} tabIndex={-1}>
          {words.desk}
        </h2>
        <span className="coach-decision-kicker">
          {fillMessage(words.round, { n: career.round })}
        </span>
      </div>
      {review ? (
        <details className="coach-decision-review">
          <summary>{words.review}</summary>
          <p lang="pt-BR">
            <strong>{review.title}</strong>
          </p>
          <p lang="pt-BR">{review.detail}</p>
        </details>
      ) : null}
      {latest ? (
        <p className="coach-decision-receipt" role="status" lang="pt-BR">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>
            <strong>{latest.title}</strong>
            {latest.detail}
          </span>
        </p>
      ) : event ? (
        <>
          <div lang="pt-BR">
            <p className="coach-decision-kicker">{event.category}</p>
            <h3>{event.title}</h3>
            <p>{event.context}</p>
          </div>
          <fieldset className="coach-decision-options" disabled={busy}>
            <legend>{words.choose}</legend>
            {event.options.map((option) => (
              <label className="coach-decision-option" key={option.id} lang="pt-BR">
                <input
                  type="radio"
                  name={groupId}
                  value={option.id}
                  checked={selected === option.id}
                  onChange={() => setSelected(option.id)}
                />
                <span>
                  <strong>{option.title}</strong>
                  <span>{option.tradeoff}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="coach-decision-footer">
            <p>{words.skip}</p>
            <Button
              type="button"
              disabled={!choice || busy}
              onClick={() => {
                if (!choice) return;
                const next = applyCoachDecision(career, event.id, choice.id);
                if (next !== career) {
                  onCommit(next);
                  heading.current?.focus({ preventScroll: true });
                }
              }}
            >
              {words.confirm}
            </Button>
          </div>
        </>
      ) : (
        <p className="file-note">{words.quiet}</p>
      )}
    </section>
  );
}
