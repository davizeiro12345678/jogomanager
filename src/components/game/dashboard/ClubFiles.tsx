import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { SavedText } from "@/components/game/SavedText";
import { SectionCard } from "@/components/game/screen-kit";
import { HudBar } from "@/components/ui/hud";
import { type Tone, toneClass, toneFor } from "@/components/ui/hud-tone";
import { recentMatches, squadAvailability } from "@/game/career-desk";
import { CLUBS } from "@/game/data/leagues";
import { formOf } from "@/game/events";
import type { CareerState } from "@/game/types";
import { usePositionCodes } from "@/hooks/usePositionCodes";
import type { DashboardMessages } from "@/i18n/dashboard-messages";
import { fillMessage } from "@/i18n/feature-messages";

const RESULT_TONE: Record<"V" | "E" | "D", Tone> = { V: "good", E: "neutral", D: "bad" };

function CardLink({ to, children }: { to: "/history" | "/squad" | "/news"; children: string }) {
  return (
    <Link to={to} className="file-card-link">
      {children}
      <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}

function ResultsFile({ career, words }: { career: CareerState; words: DashboardMessages }) {
  const matches = recentMatches(career, 6);
  const resultName = { V: words.won, E: words.drawn, D: words.lost };
  const scored = matches.reduce((sum, m) => sum + m.goalsFor, 0);
  const against = matches.reduce((sum, m) => sum + m.goalsAgainst, 0);
  const streak =
    career.streak > 1
      ? fillMessage(words.streakWon, { n: career.streak })
      : career.streak < -1
        ? fillMessage(words.streakLost, { n: -career.streak })
        : "";
  return (
    <SectionCard
      title={words.results}
      action={<CardLink to="/history">{words.history}</CardLink>}
      state={
        matches.length
          ? undefined
          : { kind: "empty", title: words.noResults, hint: words.noResultsHint }
      }
    >
      <p className="file-card-note">
        {[fillMessage(words.goals, { scored, against }), streak].filter(Boolean).join(" · ")}
      </p>
      <ol className="file-rows">
        {matches.map((match) => (
          <li key={`${match.round}-${match.rivalId}`}>
            <span className={`file-pip ${toneClass[RESULT_TONE[match.result]]}`}>
              <span aria-hidden="true">{resultName[match.result].slice(0, 1)}</span>
              <span className="sr-only">{resultName[match.result]}</span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{CLUBS[match.rivalId]?.name ?? match.rivalId}</span>
              <small>
                {fillMessage(words.round, { n: match.round })} ·{" "}
                {match.atHome ? words.homeShort : words.awayShort}
              </small>
            </span>
            <span className="hud-num font-bold">
              {match.goalsFor}–{match.goalsAgainst}
            </span>
          </li>
        ))}
      </ol>
    </SectionCard>
  );
}

function SquadFile({
  career,
  unhappy,
  words,
}: {
  career: CareerState;
  unhappy: number;
  words: DashboardMessages;
}) {
  const codes = usePositionCodes();
  const players = Object.values(career.players);
  const average = (read: (p: (typeof players)[number]) => number) =>
    players.reduce((sum, p) => sum + read(p), 0) / Math.max(1, players.length);
  const morale = average((p) => p.morale);
  const form = average(formOf);
  const { injured, suspended } = squadAvailability(players);
  const top = [...players].sort((a, b) => b.goals - a.goals || b.ovr - a.ovr).slice(0, 3);
  return (
    <SectionCard
      title={words.squad}
      action={<CardLink to="/squad">{words.openSquad}</CardLink>}
      state={players.length ? undefined : { kind: "empty", title: words.squad }}
    >
      <div className="grid gap-4">
        <HudBar label={words.morale} value={morale} tone={toneFor(morale)} />
        <HudBar label={words.form} value={form} tone={toneFor(form)} />
        <dl className="file-counts">
          {[
            [words.injured, injured],
            [words.suspended, suspended],
            [words.unhappy, unhappy],
          ].map(([label, count]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className={count ? "tone-warn text-tone" : undefined}>{count}</dd>
            </div>
          ))}
        </dl>
        <div>
          <h3 className="file-card-note">{words.topPlayers}</h3>
          <ol className="file-rows">
            {top.map((p) => (
              <li key={p.id}>
                <span className="file-pip tone-neutral">{codes[p.pos]}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{p.name}</span>
                  <small>
                    {p.goals === 1
                      ? words.playerGoal
                      : fillMessage(words.playerGoals, { n: p.goals })}
                  </small>
                </span>
                <span className="hud-num font-bold">{Math.round(p.ovr)}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </SectionCard>
  );
}

function NewsFile({ career, words }: { career: CareerState; words: DashboardMessages }) {
  const news = career.news.slice(0, 3);
  return (
    <SectionCard
      title={words.news}
      action={<CardLink to="/news">{words.allNews}</CardLink>}
      state={
        news.length ? undefined : { kind: "empty", title: words.noNews, hint: words.noNewsHint }
      }
    >
      <ul className="file-news">
        {news.map((item) => (
          <li key={item.id}>
            <h3>
              <SavedText>{item.title}</SavedText>
            </h3>
            <p>
              <SavedText>{item.body}</SavedText>
            </p>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/** The record behind the season: results, people and what is being said. */
export function ClubFiles(props: {
  career: CareerState;
  unhappy: number;
  words: DashboardMessages;
}) {
  return (
    <div className="file-cards">
      <ResultsFile {...props} />
      <SquadFile {...props} />
      <NewsFile {...props} />
    </div>
  );
}
