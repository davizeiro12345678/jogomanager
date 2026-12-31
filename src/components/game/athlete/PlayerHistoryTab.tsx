import { Link } from "@tanstack/react-router";

import { SavedText } from "@/components/game/SavedText";
import { buttonVariants } from "@/components/ui/button-variants";
import { CLUBS } from "@/game/data/leagues";
import { careerTotals } from "@/game/player-career/engine";
import type { PlayerCareerState } from "@/game/player-career/types";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { fixedDecimals } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { Facts } from "./PlayerStats";

export function HistoryTab({ state }: { state: PlayerCareerState }) {
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  const totals = careerTotals(state);
  const lines = [...state.history, ...(state.retired ? [] : [state.current])];
  return (
    <>
      <div className="athlete-columns">
        <section className="athlete-block">
          <h2>{text.tab_historico}</h2>
          <Facts
            rows={[
              [text.matches, totals.apps],
              [text.goals, totals.goals],
              [text.assists, totals.assists],
              [text.averageRating, totals.avg ? fixedDecimals(totals.avg, 2, lang) : "—"],
              [text.nationalTeam, `${state.nationalCaps} / ${state.nationalGoals}`],
            ]}
          />
        </section>
        <section className="athlete-block">
          <h2>{text.awards}</h2>
          {state.awards.length ? (
            <ul className="athlete-news">
              {state.awards.map((award, index) => (
                <li key={index} data-tone="good">
                  <SavedText>{award}</SavedText>
                </li>
              ))}
            </ul>
          ) : (
            <p>{text.noAwards}</p>
          )}
          {state.retired ? (
            <Link to="/new" className={buttonVariants()}>
              {text.coachNext}
            </Link>
          ) : null}
        </section>
      </div>
      <section className="athlete-block">
        <h2 id="athlete-seasons">{text.seasonsTitle}</h2>
        {/* The season stays in view while the figures scroll on a phone. */}
        <div
          className="athlete-scroll"
          role="region"
          aria-labelledby="athlete-seasons"
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                {[
                  text.season,
                  text.club,
                  text.age,
                  text.matches,
                  text.goals,
                  text.assists,
                  text.rating,
                ].map((label) => (
                  <th key={label} scope="col">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lines.map((line, index) => (
                <tr key={index}>
                  <th scope="row">{line.season}</th>
                  <td>{CLUBS[line.clubId]?.name ?? line.clubId}</td>
                  <td>{line.age}</td>
                  <td>{line.apps}</td>
                  <td>{line.goals}</td>
                  <td>{line.assists}</td>
                  <td>{line.apps ? fixedDecimals(line.ratingSum / line.apps, 2, lang) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
