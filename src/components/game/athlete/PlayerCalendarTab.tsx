import { Crest } from "@/components/game/Crest";
import { EmptyState } from "@/components/ui/content-state";
import { CLUBS } from "@/game/data/leagues";
import { opponentFor, seasonLength } from "@/game/player-career/engine";
import type { PlayerCareerState } from "@/game/player-career/types";
import { athletePanelMessages } from "@/i18n/athlete-panel-messages";
import { fillMessage, fixedDecimals } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";

export function PlayerCalendarTab({ state }: { state: PlayerCareerState }) {
  const { lang } = useT();
  const text = athletePanelMessages(lang);
  const left = state.retired ? 0 : Math.max(0, seasonLength(state) - state.week + 1);
  const upcoming = Array.from({ length: Math.min(8, left) }, (_, index) => {
    const week = state.week + index;
    return { week, ...opponentFor({ ...state, week }) };
  });
  return (
    <div className="athlete-columns">
      <section className="athlete-block">
        <h2>{text.upcoming}</h2>
        <p className="athlete-note">{fillMessage(text.upcomingHint, { season: state.season })}</p>
        {upcoming.length ? (
          <ol className="athlete-list">
            {upcoming.map(({ week, club, home }) => (
              <li key={week} data-now={week === state.week || undefined}>
                <Crest club={club} size={28} />
                <span>
                  <strong>{club.name}</strong>
                  <span className="athlete-note">
                    {fillMessage(text.week, { n: week })} · {home ? text.home : text.away}
                    {week === state.week ? ` · ${text.nextMatch}` : ""}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p>{text.noUpcoming}</p>
        )}
      </section>
      <section className="athlete-block">
        <h2>{text.recent}</h2>
        {state.recent.length ? (
          <ol className="athlete-list">
            {state.recent.map((match, index) => {
              const club = CLUBS[match.opponentId];
              return (
                <li key={`${match.week}-${match.opponentId}-${index}`}>
                  {club ? <Crest club={club} size={28} /> : null}
                  <span>
                    <strong>
                      {match.goalsFor} × {match.goalsAgainst} {club?.name ?? match.opponentId}
                    </strong>
                    <span className="athlete-note">
                      {fillMessage(text.week, { n: match.week })} ·{" "}
                      {match.home ? text.home : text.away} ·{" "}
                      {fillMessage(text.minutes, { n: match.minutes })}
                    </span>
                    <span className="athlete-note">
                      {text.rating}:{" "}
                      {match.rating == null ? "—" : fixedDecimals(match.rating, 1, lang)} ·{" "}
                      {text.goals}: {match.goals} · {text.assists}: {match.assists}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        ) : (
          <EmptyState title={text.noMatch} hint={text.noMatchHint} />
        )}
      </section>
    </div>
  );
}
