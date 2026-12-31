import { Check } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { seasonLength } from "@/game/player-career/engine";
import {
  seasonObjectives,
  seasonTotals,
  type SeasonObjective,
} from "@/game/player-career/objectives";
import type { PlayerCareerState } from "@/game/player-career/types";
import { athletePanelMessages, type AthletePanelText } from "@/i18n/athlete-panel-messages";
import { fillMessage, fixedDecimals } from "@/i18n/feature-messages";
import type { Lang } from "@/i18n/locale-catalog";
import { useT } from "@/i18n/provider";

/** The engine names each target; the words come from the reader's language. */
function describe(
  objective: SeasonObjective,
  state: PlayerCareerState,
  text: AthletePanelText,
  lang: Lang,
) {
  const { id, current, target } = objective;
  if (id === "regularidade") {
    const missing = Math.max(0, 4 - seasonTotals(state).apps);
    return {
      title: text.regularidade,
      hint: text.regularidadeHint,
      now: missing
        ? fillMessage(text.regularidadeWait, { n: missing })
        : fillMessage(text.regularidadeNow, {
            n: fixedDecimals(current, 2, lang),
            total: fixedDecimals(target, 2, lang),
          }),
    };
  }
  const key =
    id === "impacto" && /^(?:GOL|ZAG|LAT|VOL)$/.test(state.position)
      ? "firme"
      : id === "minutos" || id === "impacto"
        ? id
        : null;
  if (!key) return { title: objective.title, hint: objective.detail, now: objective.display };
  return {
    title: text[key],
    hint: text[`${key}Hint`],
    now: fillMessage(text[`${key}Now`], { n: current, total: target }),
  };
}

export function PlayerObjectives({ state }: { state: PlayerCareerState }) {
  const { lang } = useT();
  if (state.retired) return null;
  const text = athletePanelMessages(lang);
  const objectives = seasonObjectives(state, seasonLength(state));
  const done = objectives.filter((objective) => objective.complete).length;
  const score = fillMessage(text.objectivesDone, { done, total: objectives.length });
  return (
    <section className="athlete-block" aria-labelledby="career-goals-heading">
      <h2 id="career-goals-heading">{text.objectives}</h2>
      <p className="athlete-note">
        <span aria-label={score}>{score}</span>. {text.objectivesHint}
      </p>
      <ul className="athlete-goals">
        {objectives.map((objective) => {
          const { title, hint, now } = describe(objective, state, text, lang);
          return (
            <li key={objective.id} data-complete={objective.complete}>
              <h3>{title}</h3>
              <p>
                {objective.complete ? <Check size={16} aria-hidden="true" /> : null}
                {objective.complete ? text.reachedGoal : now}
              </p>
              <Progress
                value={objective.current}
                max={objective.target}
                valueText={now}
                tone={objective.complete ? "good" : undefined}
                aria-label={title}
              />
              <p className="athlete-note">{hint}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
