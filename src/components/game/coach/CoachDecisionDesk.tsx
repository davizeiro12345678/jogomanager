import { CheckCircle2 } from "lucide-react";
import { useId, useRef, useState } from "react";

import { SavedText } from "@/components/game/SavedText";
import { Button } from "@/components/ui/button";
import { toneClass } from "@/components/ui/hud-tone";
import { applyCoachDecision, coachDecision, coachDecisionId } from "@/game/coach-decisions";
import type { CareerState } from "@/game/types";
import { coachMessages } from "@/i18n/coach-messages";
import { useT } from "@/i18n/provider";
import "@/components/game/career-file.css";

/**
 * A pending case is the first thing to decide on the page; without one the desk
 * is a single line. The stories are written in Portuguese and go into the save
 * as they are; `SavedText` shows them in the language of the player.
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
  const latest = career.world?.memories.find(({ id }) => id === coachDecisionId(career));
  const event = latest ? null : coachDecision(career);
  const review = career.world?.memories.find(
    ({ id, clubId }) =>
      clubId === career.clubId && id.startsWith("coach-decision:") && id.endsWith(":review"),
  );
  const choice = event?.options.find(({ id }) => id === selected);
  return (
    <section
      className={event ? `file-decision coach-case ${toneClass.warn}` : "coach-desk"}
      id="coach-decisions"
      aria-labelledby="coach-decisions-title"
    >
      <div>
        {event ? (
          <p className="coach-case-kicker">
            {words.desk} · <SavedText>{event.category}</SavedText>
          </p>
        ) : null}
        <h2 id="coach-decisions-title" ref={heading} tabIndex={-1}>
          {event ? <SavedText>{event.title}</SavedText> : words.desk}
        </h2>
        {event ? (
          <>
            <p>
              <SavedText>{event.context}</SavedText>
            </p>
            <fieldset className="coach-case-options" disabled={busy}>
              <legend>{words.choose}</legend>
              {event.options.map((option) => (
                <label className="coach-case-option" key={option.id}>
                  <input
                    type="radio"
                    name={groupId}
                    value={option.id}
                    checked={selected === option.id}
                    onChange={() => setSelected(option.id)}
                  />
                  <span>
                    <strong>
                      <SavedText>{option.title}</SavedText>
                    </strong>
                    <span>
                      <SavedText>{option.tradeoff}</SavedText>
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="file-decision-actions">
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
              <p>{words.skip}</p>
            </div>
          </>
        ) : latest ? (
          <p className="coach-desk-receipt" role="status">
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>
              <strong>
                <SavedText>{latest.title}</SavedText>
              </strong>{" "}
              <SavedText>{latest.detail}</SavedText>
            </span>
          </p>
        ) : (
          <p>{words.quiet}</p>
        )}
        {review ? (
          <details className="coach-desk-review">
            <summary>{words.review}</summary>
            <p>
              <strong>
                <SavedText>{review.title}</SavedText>
              </strong>{" "}
              <SavedText>{review.detail}</SavedText>
            </p>
          </details>
        ) : null}
      </div>
    </section>
  );
}
