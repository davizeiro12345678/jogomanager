import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button-variants";
import { useLeagueWords } from "@/hooks/useLeagueWords";
import { useT } from "@/i18n/context";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { richText } from "@/i18n/rich-text";
import { countryIn } from "@/lib/league-countries";
import { LEAGUE_LABELS } from "@/lib/league-labels";
import type { LeagueTable, StandingRow, TopPlayer } from "@/lib/real-football.functions";

/** Data-driven, league-specific sections; every sentence is derived from the real numbers. */

const ppg = (s: StandingRow["home"]) => (s.played ? (s.win * 3 + s.draw) / s.played : 0);
const rowClass = "flex items-center gap-3 border-t border-border py-3";

export function LeagueSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="scroll-mt-6 font-display text-2xl leading-tight">
        {title}
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-4 [&>p]:max-w-2xl">{children}</div>
    </section>
  );
}

function PlayerList({
  title,
  id,
  players,
  metric,
}: {
  title: string;
  id: string;
  players: TopPlayer[];
  metric: "goals" | "assists";
}) {
  const { words } = useLeagueWords();
  if (!players.length) return null;
  return (
    <LeagueSection id={id} title={title}>
      <ol className="grid gap-x-8 sm:grid-cols-2">
        {players.map((p, i) => (
          <li key={p.name + i} className={rowClass}>
            <span className="w-6 text-sm tabular-nums text-muted-foreground">{i + 1}</span>
            {p.photo && (
              <img
                src={p.photo}
                alt=""
                width={36}
                height={36}
                loading="lazy"
                className="size-9 rounded-full object-cover"
              />
            )}
            <span className="min-w-0 flex-1">
              <strong>{p.name}</strong>
              <span className="block text-sm text-muted-foreground">
                {[p.team, p.age && fillMessage(words.age, { n: p.age }), p.nationality]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            <span className="text-end tabular-nums">
              <strong>{fillMessage(words[metric], { n: p[metric] })}</strong>
              <span className="block text-sm text-muted-foreground">
                {fillMessage(words.matches, { n: p.apps })}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </LeagueSection>
  );
}

export function TopPlayers({ table }: { table: LeagueTable }) {
  const { words, decimal } = useLeagueWords();
  const [top] = table.scorers;
  const [server] = table.assisters;
  return (
    <>
      {top && (
        <p className="max-w-2xl">
          {richText(
            fillMessage(
              !top.apps
                ? words.scorer
                : top.goals && top.minutes
                  ? words.scorerMinutes
                  : words.scorerAverage,
              {
                name: top.name,
                team: top.team,
                goals: top.goals,
                apps: top.apps,
                average: decimal(top.goals / top.apps),
                minutes: Math.round(top.minutes / top.goals),
              },
            ),
            { b: (name) => <strong>{name}</strong> },
          )}
          {server &&
            ` ${fillMessage(words.assister, {
              name: server.name,
              team: server.team,
              n: server.assists,
            })}`}
        </p>
      )}
      <PlayerList
        title={words.scorersTitle}
        id="artilharia"
        players={table.scorers}
        metric="goals"
      />
      <PlayerList
        title={words.assistersTitle}
        id="assistencias"
        players={table.assisters}
        metric="assists"
      />
    </>
  );
}

export function Prospects({ table }: { table: LeagueTable }) {
  const { words, decimal } = useLeagueWords();
  const seen = new Set<string>();
  const young = [...table.scorers, ...table.assisters]
    .filter((p) => p.age !== null && p.age <= 23)
    .filter((p) => (seen.has(p.name) ? false : (seen.add(p.name), true)))
    .slice(0, 6);
  if (!young.length) return null;
  return (
    <LeagueSection id="promessas" title={words.prospectsTitle}>
      <p>{words.prospects}</p>
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
        {young.map((p) => (
          <li key={p.name} className="border-t border-border py-3">
            <strong>{p.name}</strong>
            <span className="block text-sm text-muted-foreground">
              {fillMessage(words.age, { n: p.age! })} · {p.team}
            </span>
            <span className="block text-sm tabular-nums text-muted-foreground">
              {fillMessage(p.rating ? words.prospectRated : words.prospect, {
                goals: p.goals,
                assists: p.assists,
                rating: decimal(p.rating ?? 0),
              })}
            </span>
          </li>
        ))}
      </ul>
    </LeagueSection>
  );
}

function VenueList({ title, rows }: { title: string; rows: StandingRow[] }) {
  const { words, decimal } = useLeagueWords();
  return (
    <div>
      <h3 className="font-sans text-base font-semibold tracking-normal">{title}</h3>
      <ul className="mt-2">
        {rows.map((r) => (
          <li key={r.team.id} className="border-t border-border py-3">
            {r.team.name}
            <span className="block text-sm tabular-nums text-muted-foreground">
              {fillMessage(words.venuePoints, {
                home: decimal(ppg(r.home)),
                away: decimal(ppg(r.away)),
              })}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HomeAway({ rows }: { rows: StandingRow[] }) {
  const { words } = useLeagueWords();
  if (rows.length < 6) return null;
  const byVenue = [...rows].sort((a, b) => ppg(b.home) - ppg(b.away) - (ppg(a.home) - ppg(a.away)));
  return (
    <LeagueSection id="casa-fora" title={words.venueTitle}>
      <div className="grid gap-6 sm:grid-cols-2 sm:gap-8">
        <VenueList title={words.strongHome} rows={byVenue.slice(0, 3)} />
        <VenueList title={words.strongAway} rows={byVenue.slice(-3).reverse()} />
      </div>
      <p>{words.venueTip}</p>
    </LeagueSection>
  );
}

// The data source describes the places in English: "Promotion - Champions League (Group Stage: )".
// Each part is replaced by the word at the same place of `stakes`, in the catalogue.
const ZONE_PARTS: readonly RegExp[] = [
  /^Promotion - /i,
  /^Promotion\b/i,
  /^Relegation - /i,
  /\(Relegation\)/i,
  /^Relegation\b/i,
  /Group Stage/i,
  /League (?:Phase|Stage)/i,
  /Qualification|Qualifying(?: Round)?/i,
  /Play[ -]?Offs?/i,
];
const zoneName = (description: string, stakes: readonly string[]) =>
  ZONE_PARTS.reduce((text, part, at) => text.replace(part, stakes[at]!), description)
    .replace(/\s*\(Promotion\)/i, "")
    .replace(/\s*:\s*\)/, ")");

export function Zones({ rows }: { rows: StandingRow[] }) {
  const { words } = useLeagueWords();
  const zones = new Map<string, string[]>();
  for (const r of rows)
    if (r.description) zones.set(r.description, [...(zones.get(r.description) ?? []), r.team.name]);
  if (!zones.size) return null;
  return (
    <LeagueSection id="zonas" title={words.stakesTitle}>
      <dl>
        {[...zones].map(([description, teams]) => (
          <div key={description} className="border-t border-border py-3">
            <dt className="font-semibold">{zoneName(description, words.stakes)}</dt>
            <dd className="mt-1 text-muted-foreground">{teams.join(", ")}</dd>
          </div>
        ))}
      </dl>
    </LeagueSection>
  );
}

export function Injuries({ injuries }: { injuries: LeagueTable["injuries"] }) {
  const { words } = useLeagueWords();
  const absences: Record<string, string> = words.absences;
  if (!injuries.length) return null;
  return (
    <LeagueSection id="desfalques" title={words.absencesTitle}>
      <ul className="grid gap-x-8 sm:grid-cols-2">
        {injuries.map(({ player, team, reason, type }) => (
          <li key={`${team}-${player}`} className="border-t border-border py-3">
            <strong>{player}</strong>
            <span className="block text-sm text-muted-foreground">
              {[team, absences[(reason || type).toLowerCase()] ?? (reason || type)]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </li>
        ))}
      </ul>
    </LeagueSection>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  const { words } = useLeagueWords();
  return (
    <LeagueSection id="faq" title={words.faqTitle}>
      <dl className="max-w-2xl">
        {items.map((f) => (
          <div key={f.q} className="border-t border-border py-3">
            <dt className="font-semibold">{f.q}</dt>
            <dd className="mt-1 text-muted-foreground">{f.a}</dd>
          </div>
        ))}
      </dl>
    </LeagueSection>
  );
}

/** From a tablet up; on a phone the same step is in the bar at the foot of the screen. */
export function MidCta({ team }: { team?: string | undefined }) {
  const { words } = useLeagueWords();
  return (
    <aside className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 max-sm:hidden">
      <div>
        <p className="font-display text-lg">
          {team ? fillMessage(words.beat, { team }) : words.build}
        </p>
        <p className="text-sm text-muted-foreground">{words.free}</p>
      </div>
      <Link to="/new" className={buttonVariants({ variant: "outline" })}>
        {words.takeOver}
      </Link>
    </aside>
  );
}

/** The league pages, with the country beside each name. */
export function LeagueLinks({
  except,
  label = "{league}",
}: {
  except?: string;
  /** What to write around the name of the league. */
  label?: string;
}) {
  const language = featureMessageLanguage(useT().lang);
  return (
    <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
      {Object.entries(LEAGUE_LABELS)
        .filter(([slug]) => slug !== except)
        .map(([slug, league]) => (
          <li key={slug} className="border-t border-border">
            <Link
              to="/tabelas/$slug"
              params={{ slug }}
              className="flex min-h-12 items-center justify-between gap-3 py-2 font-medium text-primary underline-offset-4 hover:underline"
            >
              <span>{fillMessage(label, { league: league.name })}</span>
              <span className="text-sm font-normal text-muted-foreground">
                {countryIn(league.country, language)}
              </span>
            </Link>
          </li>
        ))}
    </ul>
  );
}

export function OtherLeagues({ current }: { current: string }) {
  const { words } = useLeagueWords();
  return (
    <nav aria-labelledby="outras-tabelas">
      <h2 id="outras-tabelas" className="mb-4 font-display text-2xl leading-tight">
        {words.otherTables}
      </h2>
      <LeagueLinks except={current} label={words.leagueTable} />
    </nav>
  );
}
