import { useState } from "react";

import { Crest } from "@/components/game/Crest";
import { Chips } from "@/components/game/creation-parts";
import { SavedText } from "@/components/game/SavedText";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/content-state";
import { CLUBS } from "@/game/data/leagues";
import {
  advanceWeek,
  opponentFor,
  prepareMoments,
  trainingOutlook,
} from "@/game/player-career/engine";
import type {
  AttributeGroup,
  PlayerCareerState,
  TrainingIntensity,
} from "@/game/player-career/types";
import { useSavedText } from "@/hooks/useSavedText";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { fillMessage, fixedDecimals } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { Facts } from "./PlayerStats";

const INTENSITIES: TrainingIntensity[] = ["leve", "normal", "pesado"];

export function WeekTab({
  state,
  commit,
}: {
  state: PlayerCareerState;
  commit: (s: PlayerCareerState) => void;
}) {
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  const read = useSavedText();
  const keeper = state.position === "GOL";
  const areas: AttributeGroup[] = keeper
    ? ["goleiro", "fisico", "mental", "tecnico"]
    : ["tecnico", "fisico", "mental", "defensivo"];
  const [focus, setFocus] = useState<AttributeGroup[]>(
    keeper ? ["goleiro", "mental"] : ["tecnico", "fisico"],
  );
  const [intensity, setIntensity] = useState<TrainingIntensity>("normal");
  const [choices, setChoices] = useState<Record<string, string>>({});
  if (state.retired) return <EmptyState title={text.over} hint={text.overHint} />;

  const outlook = trainingOutlook(state, intensity);
  const { club: opponent, home } = opponentFor(state);
  const myClub = CLUBS[state.clubId];
  const moments = state.pendingMoment?.week === state.week ? state.pendingMoment.moments : null;
  const last = state.lastMatch;
  const lastOpponent = last ? CLUBS[last.opponentId] : undefined;
  // He played it for the club he has left: no match yet at the new one.
  const lastClub =
    last && last.minutes > 0 && !state.current.apps
      ? CLUBS[state.history.at(-1)?.clubId ?? state.clubId]
      : myClub;

  /** Two areas at most: a third choice takes the place of the older one. */
  const toggle = (area: AttributeGroup) =>
    setFocus((current) =>
      current.includes(area)
        ? current.filter((item) => item !== area)
        : [...current.slice(-1), area],
    );
  const play = () => {
    commit(advanceWeek(state, { focus: focus.length ? focus : [areas[0]!], intensity, choices }));
    setChoices({});
  };

  return (
    <div className="athlete-week">
      <div>
        <section className="athlete-block">
          <h2>{text.nextMatch}</h2>
          <div className="athlete-versus">
            {myClub ? <Crest club={myClub} size={48} /> : null}
            <span aria-hidden="true">×</span>
            {opponent ? <Crest club={opponent} size={48} /> : null}
            <p>
              <strong>{opponent?.name}</strong>
              <span className="athlete-note">{home ? text.home : text.away}</span>
            </p>
          </div>
        </section>
        <section className="athlete-block">
          <h2>{text.training}</h2>
          <p className="athlete-note">{state.injury ? text.injured : text.trainingHint}</p>
          <fieldset disabled={Boolean(state.injury)}>
            <div className="choices" role="group" aria-label={text.trainingAreas}>
              <p aria-hidden="true">{text.trainingAreas}</p>
              <div>
                {areas.map((area) => (
                  <button
                    key={area}
                    type="button"
                    className="choice"
                    aria-pressed={focus.includes(area)}
                    onClick={() => toggle(area)}
                  >
                    {text[`group_${area}`]}
                  </button>
                ))}
              </div>
            </div>
            <Chips
              label={text.intensity}
              value={intensity}
              onChange={setIntensity}
              options={INTENSITIES.map((id) => ({
                id,
                label: text[`int_${id}`],
                hint: fillMessage(text.injuryRisk, {
                  n: fixedDecimals(trainingOutlook(state, id).injuryRisk * 100, 1, lang),
                }),
              }))}
            />
          </fieldset>
          <p role="status">
            {fillMessage(text.energyChange, {
              now: Math.round(state.energy),
              after: Math.round(outlook.energyAfter),
            })}{" "}
            {outlook.energyAfter < 40 ? text.lowEnergy : null}
          </p>
        </section>
        {/* An injured athlete stays out, so there is nothing to decide. */}
        {state.injury ? null : (
          <section className="athlete-block">
            <h2>{text.moments}</h2>
            {moments ? (
              moments.map((moment) => (
                <div key={moment.id} className="athlete-moment">
                  <p>
                    <b>{moment.minute}’</b> <SavedText>{moment.prompt}</SavedText>
                  </p>
                  <div className="choices">
                    <div
                      data-cards
                      role="group"
                      aria-label={read?.(moment.prompt) ?? moment.prompt}
                    >
                      {moment.options.map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          className="choice"
                          aria-pressed={choices[moment.id] === option.id}
                          onClick={() =>
                            setChoices((current) => ({ ...current, [moment.id]: option.id }))
                          }
                        >
                          <span>
                            <SavedText>{option.label}</SavedText>
                            <small>
                              {fillMessage(text.risk, { n: Math.round(option.risk * 100) })}
                            </small>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <>
                <p className="athlete-note">{text.momentsHint}</p>
                <Button variant="outline" onClick={() => commit(prepareMoments(state))}>
                  {text.decide}
                </Button>
              </>
            )}
          </section>
        )}
      </div>
      <section className="athlete-block" aria-live="polite">
        <h2>{text.lastMatch}</h2>
        {last ? (
          <>
            <p className="athlete-score">
              {fillMessage(text.versus, {
                home: lastClub?.short ?? "",
                homeGoals: last.goalsFor,
                awayGoals: last.goalsAgainst,
                away: lastOpponent?.short ?? "",
              })}
            </p>
            <Facts
              rows={[
                [text.rating, last.rating === null ? "—" : fixedDecimals(last.rating, 1, lang)],
                [text[`role_${last.role}`], fillMessage(text.minutes, { n: last.minutes })],
                [text.goals, last.goals],
                [text.assists, last.assists],
              ]}
            />
            {last.motm ? <p className="athlete-star-line">{text.motm}</p> : null}
            <ul className="athlete-news">
              {last.reasons.map((reason, index) => (
                <li key={index}>
                  <SavedText>{reason}</SavedText>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <EmptyState title={text.noMatch} hint={text.noMatchHint} />
        )}
      </section>
      <div className="athlete-sticky">
        <Button size="lg" onClick={play}>
          {text.play}
        </Button>
      </div>
    </div>
  );
}
