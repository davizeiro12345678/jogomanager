import { Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { useId } from "react";

import { Crest } from "@/components/game/Crest";
import { GameShell } from "@/components/game/GameShell";
import { LastMatch } from "@/components/game/record/LastMatch";
import { clubMatches, tallyOf } from "@/components/game/record/season-matches";
import { SeasonMatches } from "@/components/game/record/SeasonMatches";
import { DataTable, NoCareer, PrimaryLink, SectionCard } from "@/components/game/screen-kit";
import { seasonStanding } from "@/game/career-desk";
import { CLUBS } from "@/game/data/leagues";
import { nextFixture } from "@/game/season";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { recordMessages } from "@/i18n/record-messages";
import { seasonResultsMessages } from "@/i18n/season-results-messages";
import "@/components/game/career-file.css";

/** The last match first, then the season's, then what this coach has finished and won. */
export function HistoryPage() {
  const { career, isLoading } = useCareer();
  const { lang } = useT();
  const words = seasonResultsMessages(lang);
  if (!career) return <NoCareer loading={isLoading} />;
  const { season, round } = career;
  const matches = clubMatches(career);
  const [last, ...before] = matches;
  const { played, won, drawn, lost, rate } = tallyOf(matches.filter((m) => m.season === season));

  return (
    <GameShell career={career}>
      <div className="file-page" lang={featureMessageLanguage(lang)} dir="ltr">
        <header className="file-head">
          <h1>{words.title}</h1>
          <p>
            {played
              ? fillMessage(words.line, { season, p: played, w: won, d: drawn, l: lost, rate })
              : fillMessage(words.fresh, { season, round })}
          </p>
        </header>
        {last ? (
          <LastMatch career={career} matches={[last, ...before]} />
        ) : (
          <FirstMatch career={career} />
        )}
        <div className="file-stack">
          {last ? <SeasonMatches career={career} matches={matches} /> : null}
          <Seasons career={career} />
        </div>
      </div>
    </GameShell>
  );
}

/** Nothing to look back on yet: the page points at the match that starts it. */
function FirstMatch({ career }: { career: CareerState }) {
  const words = seasonResultsMessages(useT().lang);
  const id = useId();
  const fixture = nextFixture(career);
  const atHome = fixture?.home === career.clubId;
  return (
    <section className="file-decision tone-neutral" aria-labelledby={id}>
      <div>
        <h2 id={id}>{words.first}</h2>
        <p>
          {fixture
            ? fillMessage(atHome ? words.firstHome : words.firstAway, {
                club: CLUBS[career.clubId]?.name ?? "—",
                rival: CLUBS[atHome ? fixture.away : fixture.home]?.name ?? "—",
                round: fixture.round,
              })
            : words.firstOff}
        </p>
      </div>
      <div className="file-decision-actions">
        {fixture ? (
          <PrimaryLink to="/pre-jogo">{words.prematch}</PrimaryLink>
        ) : (
          <PrimaryLink to="/league">{words.table}</PrimaryLink>
        )}
      </div>
    </section>
  );
}

/** One line until a season ends or a title is won: an empty table says nothing. */
function Seasons({ career }: { career: CareerState }) {
  const { lang } = useT();
  const words = seasonResultsMessages(lang);
  const record = recordMessages(lang);
  const { position, points, started } = seasonStanding(career);
  const { history, trophies, season, objective: goal } = career;
  const cols = record.cols.split("|");

  return (
    <div className={trophies.length ? "file-stack file-pair items-start" : undefined}>
      <SectionCard
        title={words.yours}
        action={
          <Link to="/league" className="file-card-link">
            {words.table}
          </Link>
        }
      >
        <p>
          {started && position
            ? fillMessage(words.now, { season, n: position, points, goal })
            : fillMessage(words.nowFresh, { season, goal })}
        </p>
        {trophies.length ? null : <p className="file-note mt-2">{words.noTitles}</p>}
        {history.length ? (
          <DataTable label={record.seasons} fit="cards" className="mt-4">
            <thead>
              <tr>
                {cols.map((col) => (
                  <th key={col} scope="col">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {history.map((h) => {
                const champion = CLUBS[h.championId];
                return (
                  <tr key={h.season}>
                    <th scope="row">
                      <strong>{fillMessage(record.season, { n: h.season })}</strong>
                    </th>
                    <td data-label={cols[1]}>{fillMessage(record.place, { n: h.position })}</td>
                    <td data-label={cols[2]}>{h.pts}</td>
                    <td data-label={cols[3]}>
                      {h.w}–{h.d}–{h.l}
                    </td>
                    <td data-label={cols[4]}>
                      {champion ? (
                        <span className="inline-flex items-center gap-2">
                          <Crest club={champion} size={24} detail="simple" />
                          {champion.name}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        ) : null}
      </SectionCard>
      {trophies.length ? (
        <SectionCard title={record.trophies}>
          <ul className="file-rows">
            {trophies.map((t) => (
              <li key={`${t.season}-${t.name}`}>
                <Trophy size={24} aria-hidden="true" className="text-warning" />
                <span>
                  <strong>{t.name}</strong>
                  <small>{fillMessage(record.season, { n: t.season })}</small>
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  );
}
