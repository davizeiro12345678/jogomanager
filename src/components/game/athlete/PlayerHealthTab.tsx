import { SavedText } from "@/components/game/SavedText";
import { trainingOutlook } from "@/game/player-career/engine";
import type { PlayerCareerState, TrainingIntensity } from "@/game/player-career/types";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { fillMessage } from "@/i18n/feature-messages";
import { fixedDecimals } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { Facts } from "./PlayerStats";

const INTENSITIES: TrainingIntensity[] = ["leve", "normal", "pesado"];

export function PlayerHealthTab({ state }: { state: PlayerCareerState }) {
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  return (
    <>
      <section className="athlete-block">
        <h2>{text.recovery}</h2>
        {state.injury ? (
          <p>
            <SavedText>{state.injury.label}</SavedText>.{" "}
            {fillMessage(text.weeksOut, { n: state.injury.weeksLeft })}
          </p>
        ) : (
          <p>{text.noInjury}</p>
        )}
      </section>
      <section className="athlete-block">
        <h2>{text.compare}</h2>
        <p className="athlete-note">{text.compareHint}</p>
        <div className="athlete-columns">
          {INTENSITIES.map((intensity) => {
            const outlook = trainingOutlook(state, intensity);
            return (
              <article key={intensity}>
                <h3>{text[`int_${intensity}`]}</h3>
                <Facts
                  rows={[
                    [
                      text.energy,
                      `${Math.round(state.energy)}% → ${Math.round(outlook.energyAfter)}%`,
                    ],
                    [text.injury, `${fixedDecimals(outlook.injuryRisk * 100, 1, lang)}%`],
                  ]}
                />
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}
