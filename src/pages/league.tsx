import { CompetitionRules } from "@/components/game/CompetitionRules";
import { FixtureRow } from "@/components/game/FixtureRow";
import { Flag } from "@/components/game/Flag";
import { GameShell } from "@/components/game/GameShell";
import { LeagueStandings } from "@/components/game/LeagueStandings";
import { LedgerEntry } from "@/components/game/LedgerEntry";
import { NoCareer, SectionCard } from "@/components/game/screen-kit";
import { toneFor } from "@/components/ui/hud-tone";
import { NearViewport } from "@/components/ui/near-viewport";
import { CLUBS, getLeague } from "@/game/data/leagues";
import { tableGroups } from "@/game/standings";
import { leagueClubIds } from "@/game/league-clubs";
import { pyramidZones } from "@/game/pyramid";
import { computeTable, roundFixtures } from "@/game/season";
import type { CareerState } from "@/game/types";
import { useCareer } from "@/hooks/useCareer";
import { competitionMessages } from "@/i18n/competition-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { leagueCountry } from "@/lib/league-options";
import "@/components/game/career-file.css";
import "@/components/game/competition-interface.css";

const loadSeasonRace = () => import("@/components/game/dashboard/SeasonRaceCard");

/** The table answers first; the rounds, the race and the rulebook follow. */
export function LeaguePage() {
  const { career, isLoading } = useCareer();
  const { lang } = useT();
  const words = competitionMessages(lang);
  const locale = featureMessageLanguage(lang);
  if (!career) return <NoCareer loading={isLoading} />;

  const league = getLeague(career.leagueId);
  const table = computeTable(career);
  const position = table.findIndex((r) => r.clubId === career.clubId) + 1;
  const row = table[position - 1];
  // In a divided league the place is the one in the group, as in the tables below.
  const group = tableGroups(career.leagueId, leagueClubIds(career), career.fixtures)?.find((ids) =>
    ids.includes(career.clubId),
  );
  const place = group
    ? table.filter((r) => group.includes(r.clubId)).findIndex((r) => r.clubId === career.clubId) + 1
    : position;
  const zone = pyramidZones(
    career.leagueId,
    table.length,
    career.pyramidSlots,
    career.calendarYear ?? career.season,
  )[position - 1];
  /** Before the first match the table is only the alphabet. */
  const started = table.some((r) => r.p > 0);
  const falling = zone === "rebaixamento";
  const rate = row?.p ? (row.pts / (row.p * 3)) * 100 : 0;
  const diff = row ? row.gf - row.ga : 0;

  return (
    <GameShell career={career}>
      <div className="file-page" lang={locale} dir="ltr">
        <header className="file-head">
          <h1>
            <Flag league={league.id} country={league.country} size={28} /> {league.name}
          </h1>
          <p>
            {leagueCountry(league, lang)} ·{" "}
            {fillMessage(words.leagueNow, {
              season: career.season,
              round: career.round,
              total: Math.max(0, ...career.fixtures.map((f) => f.round)),
              clubs: table.length,
            })}
          </p>
          {career.catalogCalendarPending ? <p>{words.pending}</p> : null}
        </header>

        {row ? (
          <div className="file-ledger">
            <LedgerEntry
              label={words.position}
              value={started ? fillMessage(words.place, { n: place }) : "—"}
              tone={
                !started
                  ? undefined
                  : falling
                    ? "bad"
                    : position <= career.objective
                      ? "good"
                      : "warn"
              }
              note={
                !started
                  ? undefined
                  : falling
                    ? words.zoneDown
                    : zone === "acesso"
                      ? words.zoneUp
                      : undefined
              }
              hint={fillMessage(words.goal, { n: career.objective })}
            />
            <LedgerEntry
              label={words.points}
              value={row.pts}
              hint={fillMessage(words.games, { n: row.p })}
            />
            <LedgerEntry
              label={words.rate}
              value={`${Math.round(rate)}%`}
              tone={row.p ? toneFor(rate, { good: 60, warn: 40 }) : undefined}
              hint={words.rateHint}
            />
            <LedgerEntry
              label={words.diff}
              value={diff > 0 ? `+${diff}` : diff}
              hint={fillMessage(words.diffHint, { a: row.gf, b: row.ga })}
            />
          </div>
        ) : null}

        <section aria-labelledby="table-title">
          <div className="file-heading">
            <h2 id="table-title">{words.table}</h2>
            <span className="file-note">
              {career.round > 1
                ? fillMessage(words.updated, { n: career.round - 1 })
                : words.notStarted}
            </span>
          </div>
          <LeagueStandings career={career} table={table} />
        </section>

        <div className="file-stack mt-8">
          <div className="file-stack file-pair">
            <Round career={career} round={career.round} title={words.round} />
            {career.round > 1 ? (
              <Round career={career} round={career.round - 1} title={words.lastRound} />
            ) : null}
          </div>
          <NearViewport className="min-h-[10rem]" load={loadSeasonRace} props={{ career }} />
          <CompetitionRules career={career} />
        </div>
      </div>
    </GameShell>
  );
}

function Round({ career, round, title }: { career: CareerState; round: number; title: string }) {
  const words = competitionMessages(useT().lang);
  return (
    <SectionCard title={fillMessage(title, { n: round })}>
      <ul className="file-rows">
        {roundFixtures(career, round).map((f) => (
          <FixtureRow
            key={`${f.home}-${f.away}`}
            home={f.home}
            away={f.away}
            score={f.homeGoals === null ? null : `${f.homeGoals}–${f.awayGoals}`}
            mine={f.home === career.clubId || f.away === career.clubId}
          >
            {f.events?.length ? (
              <small>
                {f.events
                  .map((e) => {
                    const club = CLUBS[f[e.side]]?.short;
                    return `${e.minute}' ${club}${e.kind === "gol" ? "" : ` (${words[e.kind]})`}`;
                  })
                  .join(" · ")}
              </small>
            ) : null}
          </FixtureRow>
        ))}
      </ul>
    </SectionCard>
  );
}
