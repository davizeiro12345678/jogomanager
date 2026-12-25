import { Check } from "lucide-react";

import type { PlayerCareerState } from "@/game/player-career/types";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { leagueCountry } from "@/lib/league-options";
import { Facts } from "./PlayerStats";

/** What the engine asks before it calls a player up. */
const REPUTATION = 36;
const FORM = 71;

export function NationalTeamTab({ state }: { state: PlayerCareerState }) {
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  const capped = state.nationalCaps > 0;
  const reputationLeft = Math.max(0, REPUTATION - Math.round(state.reputation));
  const formLeft = Math.max(0, FORM - Math.round(state.form));
  const steps = [
    [
      text.recognition,
      reputationLeft ? fillMessage(text.recognitionLeft, { n: reputationLeft }) : text.reached,
      state.reputation >= REPUTATION,
    ],
    [
      text.goodForm,
      formLeft ? fillMessage(text.goodFormLeft, { n: formLeft }) : text.reached,
      state.form >= FORM,
    ],
    [
      text.callUp,
      capped ? fillMessage(text.callUpYes, { n: state.nationalCaps }) : text.callUpNo,
      capped,
    ],
  ] as const;
  return (
    <div className="athlete-columns">
      <section className="athlete-block">
        <h2>{leagueCountry({ country: state.nation }, lang)}</h2>
        <p className="athlete-note">{capped ? text.nationalYes : text.nationalNo}</p>
        <Facts
          rows={[
            [text.matches, state.nationalCaps],
            [text.goals, state.nationalGoals],
            [text.reputation, Math.round(state.reputation)],
          ]}
        />
      </section>
      <section className="athlete-block">
        <h2>{text.path}</h2>
        <ol className="athlete-path">
          {steps.map(([title, detail, done], index) => (
            <li key={title} data-complete={done}>
              <span aria-hidden="true">{done ? <Check size={16} /> : index + 1}</span>
              <div>
                <strong>{title}</strong>
                <p className="athlete-note">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
