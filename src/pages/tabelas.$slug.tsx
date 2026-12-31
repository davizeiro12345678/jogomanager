import { getRouteApi, Link } from "@tanstack/react-router";

import {
  Faq,
  HomeAway,
  Injuries,
  LeagueSection,
  MidCta,
  OtherLeagues,
  Prospects,
  TopPlayers,
  Zones,
} from "@/components/LeagueExtras";
import { useLeagueWords } from "@/hooks/useLeagueWords";
import { PublicLinks } from "@/components/PublicLinks";
import { StickyPlayCta } from "@/components/StickyPlayCta";
import { buttonVariants } from "@/components/ui/button-variants";
import { EmptyState } from "@/components/ui/content-state";
import { fillMessage } from "@/i18n/feature-messages";
import { richText } from "@/i18n/rich-text";
import { leagueFaq } from "@/lib/league-faq";
import { countryIn } from "@/lib/league-countries";
import type { LeagueTable, StandingRow } from "@/lib/real-football.functions";

const Route = getRouteApi("/tabelas/$slug");

function best(rows: StandingRow[], score: (r: StandingRow) => number) {
  return [...rows].sort((a, b) => score(b) - score(a))[0];
}

const ppg = (s: StandingRow["home"]) => (s.played ? (s.win * 3 + s.draw) / s.played : 0);

const formPts = (f: string | null) =>
  (f ?? "").split("").reduce((n, c) => n + (c === "W" ? 3 : c === "D" ? 1 : 0), 0);

/** `split`: the league has one table per group, and these are the rows of the first. */
function Insights({ rows, split }: { rows: StandingRow[]; split: boolean }) {
  const { words, decimal } = useLeagueWords();
  if (rows.length < 4) return null;
  const leader = rows[0]!;
  const second = rows[1]!;
  const attack = best(rows, (r) => r.all.goals.for)!;
  const defense = best(rows, (r) => -r.all.goals.against)!;
  const home = best(rows, (r) => ppg(r.home))!;
  const away = best(rows, (r) => ppg(r.away))!;
  const hot = best(rows, (r) => formPts(r.form))!;
  const gap = leader.points - second.points;
  const totalGoals = rows.reduce((n, r) => n + r.all.goals.for, 0);
  const totalPlayed = rows.reduce((n, r) => n + r.all.played, 0) / 2;
  const lead = split
    ? [words.groupLevel, words.groupOne, words.groupMany]
    : [words.leadLevel, words.leadOne, words.leadMany];
  const strong = { b: (text: string) => <strong>{text}</strong> };
  const record = ({ win, draw, lose }: StandingRow["home"]) =>
    fillMessage(words.record, { win, draw, lose });
  const facts = [
    [words.bestAttack, attack, fillMessage(words.scored, { n: attack.all.goals.for })],
    [words.bestDefence, defense, fillMessage(words.conceded, { n: defense.all.goals.against })],
    [words.bestHome, home, record(home.home)],
    [words.bestAway, away, record(away.away)],
  ] as const;
  return (
    <LeagueSection id="analise" title={words.analysisTitle}>
      <p>
        {richText(
          fillMessage(lead[Math.min(gap, 2)]!, {
            team: leader.team.name,
            points: leader.points,
            played: leader.all.played,
            second: second.team.name,
            gap,
          }),
          strong,
        )}
        {totalPlayed > 0 &&
          ` ${fillMessage(words.average, { n: decimal(totalGoals / totalPlayed) })}`}
      </p>
      <dl className="grid gap-x-8 sm:grid-cols-2">
        {facts.map(([name, row, detail]) => (
          <div key={name} className="border-t border-border py-3">
            <dt className="text-sm text-muted-foreground">{name}</dt>
            <dd>
              <strong>{row.team.name}</strong>
              <span className="block text-sm tabular-nums text-muted-foreground">{detail}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p>
        {richText(
          fillMessage(words.bestForm, { team: hot.team.name, n: formPts(hot.form) }),
          strong,
        )}
      </p>
      <h3 className="mt-2 font-display text-xl">{words.chooseTitle}</h3>
      <p>
        {fillMessage(words.choose, {
          leader: leader.team.name,
          low: rows[rows.length - 3]?.team.name ?? "",
        })}
      </p>
    </LeagueSection>
  );
}

/** The numbers of each row, in the order of `columns`, in the catalogue. */
const VALUES: readonly ((row: StandingRow) => number)[] = [
  (r) => r.points,
  (r) => r.all.played,
  (r) => r.all.win,
  (r) => r.all.draw,
  (r) => r.all.lose,
  (r) => r.all.goals.for,
  (r) => r.all.goals.against,
  (r) => r.goalsDiff,
];

// Position and club stay in view while the numbers scroll under them, so every
// cell paints its own background and its own line (collapsed borders scroll away).
const cell = "border-t border-border p-3";
const head = "p-3 font-sans text-sm font-medium normal-case tracking-normal text-muted-foreground";
const rankColumn = "sticky start-0 z-10 w-12 min-w-12 bg-card text-start";
const clubColumn =
  "sticky start-12 z-10 min-w-40 bg-card text-start max-sm:max-w-40 max-sm:border-e max-sm:border-border";

function Table({ rows, group }: { rows: StandingRow[]; group: string }) {
  const { words } = useLeagueWords();
  const results: Record<string, { short: string; name: string }> = words.results;
  const label = group ? fillMessage(words.groupStandings, { group }) : words.standings;
  return (
    <div>
      {group ? <h2 className="mb-3 font-display text-2xl">{group}</h2> : null}
      {/* `relative` keeps the hidden words of the cells inside this box; without it
          they would widen the whole page on a phone. */}
      <div
        tabIndex={0}
        role="region"
        aria-label={label}
        className="relative overflow-x-auto rounded-xl border border-border bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
          <caption className="sr-only">{label}</caption>
          <thead>
            <tr>
              <th scope="col" className={`${head} ${rankColumn}`}>
                <abbr title={words.position} className="no-underline">
                  #
                </abbr>
              </th>
              <th scope="col" className={`${head} ${clubColumn}`}>
                {words.club}
              </th>
              {words.columns.map(({ short, name }) => (
                <th key={short} scope="col" className={`${head} text-end`}>
                  <abbr title={name} className="no-underline">
                    {short}
                  </abbr>
                </th>
              ))}
              <th scope="col" className={`${head} text-start`}>
                {words.form}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.team.id}>
                <td className={`${cell} ${rankColumn}`}>{r.rank}</td>
                <th
                  scope="row"
                  className={`${cell} ${clubColumn} font-sans font-medium normal-case tracking-normal text-foreground`}
                >
                  <span className="flex items-center gap-2">
                    <img
                      src={r.team.logo}
                      alt=""
                      width={20}
                      height={20}
                      loading="lazy"
                      className="size-5 shrink-0 object-contain"
                    />
                    {r.team.name}
                  </span>
                </th>
                {VALUES.map((value, at) => (
                  <td key={at} className={`${cell} text-end ${at === 0 ? "font-bold" : ""}`}>
                    {value(r)}
                  </td>
                ))}
                <td className={`${cell} whitespace-nowrap`}>
                  {(r.form ?? "").split("").map((result, at) => {
                    const { short, name } = results[result] ?? { short: result, name: result };
                    return (
                      <span key={at} className="inline-block w-4 text-center">
                        <span aria-hidden="true">{short}</span>
                        <span className="sr-only">{name} </span>
                      </span>
                    );
                  })}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LeaguePage() {
  const { table, label } = Route.useLoaderData() as {
    table: LeagueTable | null;
    label: { name: string; country: string };
  };
  const { slug } = Route.useParams();
  const { words, language } = useLeagueWords();
  const groups = table?.groups.filter((group) => group.length > 0) ?? [];
  const rows = groups[0] ?? [];
  // A split league (MLS, Argentina) has one table per group.
  const groupName = (at: number) =>
    groups.length > 1 ? fillMessage(words.group, { n: at + 1 }) : "";
  const anchors = table
    ? (
        [
          ["analise", rows.length >= 4],
          ["artilharia", table.scorers.length > 0],
          [
            "promessas",
            [...table.scorers, ...table.assisters].some((p) => p.age !== null && p.age <= 23),
          ],
          ["casa-fora", rows.length >= 6],
          ["desfalques", table.injuries.length > 0],
          ["faq", true],
        ] as const
      ).filter(([, shown]) => shown)
    : [];
  return (
    <>
      <main className="mx-auto grid max-w-5xl grid-cols-1 gap-12 px-4 py-6 sm:px-6 sm:py-12">
        <article className="grid grid-cols-1 gap-12">
          <div>
            <h1 className="font-display text-3xl leading-tight sm:text-4xl">
              {words.standings} · {label.name}
              {table ? ` ${table.season}` : ""}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {table
                ? fillMessage(words.updated, {
                    country: countryIn(label.country, language),
                    date: new Date(table.updatedAt).toLocaleDateString(
                      language === "pt" ? "pt-BR" : language,
                      {
                        dateStyle: language === "pt" ? "short" : "medium",
                        timeZone: "America/Sao_Paulo",
                      },
                    ),
                  })
                : countryIn(label.country, language)}
            </p>
            {anchors.length > 0 && (
              <nav aria-label={words.onThisPage} className="mt-2 flex flex-wrap gap-x-6 text-sm">
                {anchors.map(([id]) => (
                  <a
                    key={id}
                    href={`#${id}`}
                    className="inline-flex min-h-11 items-center text-primary underline-offset-4 hover:underline"
                  >
                    {words.shortcuts[id]}
                  </a>
                ))}
              </nav>
            )}
            {rows.length === 0 ? (
              <EmptyState
                className="mt-6 rounded-xl border border-border bg-card"
                title={words.emptyTitle}
                hint={words.emptyHint}
                action={
                  <Link to="/tabelas" className={buttonVariants({ variant: "outline" })}>
                    {words.allTables}
                  </Link>
                }
              />
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-8">
                {groups.map((group, at) => (
                  <Table key={at} rows={group} group={groupName(at)} />
                ))}
                <div className="grid gap-1 text-sm text-muted-foreground">
                  <p className="sm:hidden">{words.swipe}</p>
                  <p>
                    {[
                      ...words.columns.map(({ short, name }) => `${short}: ${name.toLowerCase()}`),
                      words.formHint,
                    ].join(" · ")}
                  </p>
                </div>
              </div>
            )}
          </div>
          {table && (
            <>
              <Insights rows={rows} split={groups.length > 1} />
              <MidCta team={rows[0]?.team.name} />
              <TopPlayers table={table} />
              <Prospects table={table} />
              <HomeAway rows={rows} />
              <Zones rows={rows} />
              <Injuries injuries={table.injuries} />
              <Faq items={leagueFaq(table, label.name, words.faq)} />
            </>
          )}
          <div className="flex flex-wrap gap-3">
            <Link to="/new" className={buttonVariants({ size: "lg", className: "max-sm:hidden" })}>
              {words.play}
            </Link>
            <Link
              to="/guia-de-scouting"
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              {words.scoutingGuide}
            </Link>
          </div>
        </article>
        <OtherLeagues current={slug} />
        <PublicLinks />
      </main>
      <StickyPlayCta label={words.play} />
    </>
  );
}
