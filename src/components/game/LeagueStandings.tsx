import { ChevronDown } from "lucide-react";
import { Fragment, useState } from "react";

import { Crest } from "@/components/game/Crest";
import { FormPips } from "@/components/game/FormPips";
import type { FormLetter } from "@/components/game/result-words";
import { PostSeasonBracket } from "@/components/game/PostSeasonBracket";
import { DataTable, ScreenTabs } from "@/components/game/screen-parts";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { searchKey } from "@/game/club-discovery";
import { formatFor, livePostSeason } from "@/game/competition-format";
import { groupCareer } from "@/game/competition-postseason";
import { leagueQualificationPreview } from "@/game/competition-season";
import { CLUBS } from "@/game/data/leagues";
import { leagueClubIds } from "@/game/league-clubs";
import { pyramidZones, REGIONAL_LINKS } from "@/game/pyramid";
import { computeTable } from "@/game/season";
import { tableDetails, tableGroups } from "@/game/standings";
import type { CareerState, TableRow } from "@/game/types";
import { competitionMessages } from "@/i18n/competition-messages";
import { featureMessageLanguage, fillMessage } from "@/i18n/feature-messages";
import { useT } from "@/i18n/provider";
import { leagueTableMessages, placeReason } from "@/i18n/league-table-messages";
import "@/components/game/career-file.css";
import "@/components/game/competition-interface.css";

type Zone = "principal" | "preliminar" | "secondary" | "acesso" | "playoff" | "rebaixamento";

/** Leagues played in groups also show the other groups and the knock-out. */
export function LeagueStandings({ career, table }: { career: CareerState; table: TableRow[] }) {
  const { lang } = useT();
  const words = competitionMessages(lang);
  const format = formatFor(career.leagueId);
  const [view, setView] = useState(livePostSeason(career) ? "bracket" : "groups");
  const [group, setGroup] = useState(career.leagueId);
  if (!format) return <SplitStandings career={career} table={table} />;

  const own = group === career.leagueId;
  const shown = own ? career : groupCareer(career, group);
  return (
    <ScreenTabs
      label={format.name}
      value={view}
      onValueChange={setView}
      tabs={[
        { value: "groups", label: words.groupsTab },
        { value: "bracket", label: words.bracketTab },
      ]}
    >
      {view === "bracket" ? (
        <PostSeasonBracket career={career} />
      ) : (
        <>
          <Field label={words.chooseGroup} className="mb-4">
            <NativeSelect value={group} onChange={(e) => setGroup(e.target.value)}>
              {format.groups.map((id, i) => (
                <option key={id} value={id}>
                  {fillMessage(id === career.leagueId ? words.groupMine : words.group, {
                    name: `A${i + 1}`,
                  })}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Standings key={group} career={shown} table={own ? table : computeTable(shown)} />
        </>
      )}
    </ScreenTabs>
  );
}

/** Série C with 28 clubs: one league, two groups, each with its own table. */
function SplitStandings({ career, table }: { career: CareerState; table: TableRow[] }) {
  const words = competitionMessages(useT().lang);
  const groups = tableGroups(career.leagueId, leagueClubIds(career), career.fixtures);
  const own = groups?.findIndex((ids) => ids.includes(career.clubId)) ?? -1;
  const [group, setGroup] = useState(Math.max(0, own));
  if (!groups) return <Standings career={career} table={table} />;
  return (
    <>
      <Field label={words.chooseGroup} className="mb-4">
        <NativeSelect value={group} onChange={(e) => setGroup(Number(e.target.value))}>
          {groups.map((_, i) => (
            <option key={i} value={i}>
              {fillMessage(i === own ? words.groupMine : words.group, { name: "AB"[i]! })}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Standings key={group} career={career} table={table} only={groups[group]!} />
    </>
  );
}

/** The full table: the club stays in place and the figures scroll beside it. */
function Standings({
  career,
  table,
  only,
}: {
  career: CareerState;
  table: TableRow[];
  /** One group of the league: places count inside it, zones come from the whole table. */
  only?: string[];
}) {
  const { lang } = useT();
  const words = leagueTableMessages(lang);
  const locale = featureMessageLanguage(lang);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);

  const zones = pyramidZones(
    career.leagueId,
    table.length,
    career.pyramidSlots,
    career.calendarYear ?? career.season,
  );
  const entries = leagueQualificationPreview(career, table);
  const regional = REGIONAL_LINKS[career.leagueId];
  const zoneOf = (row: TableRow, index: number): Zone | null => {
    if (regional)
      return index < Math.min(career.leagueId === "x5686" ? 8 : 4, table.length) ? "playoff" : null;
    if (zones[index]) return zones[index]!;
    const mine = entries.filter((e) => e.clubId === row.clubId);
    const primary = mine.find((e) => e.competitionId.startsWith("continental:"));
    if (primary) return primary.phase;
    return mine.some((e) => /^(secondary|conference):/.test(e.competitionId)) ? "secondary" : null;
  };
  const target = (zone: Zone | null) => (zone ? words[zone] : regional ? words.out : words.stay);

  const lastRound = Math.max(
    0,
    ...career.fixtures.filter((f) => !f.stage && f.homeGoals !== null).map((f) => f.round),
  );
  const inGroup = (row: TableRow) => !only || only.includes(row.clubId);
  const previous =
    lastRound > 1
      ? computeTable({
          ...career,
          fixtures: career.fixtures.filter((f) => f.round < lastRound),
        }).filter(inGroup)
      : [];
  const rows = table
    .map((row, index) => ({ row, zone: zoneOf(row, index) }))
    .filter(({ row }) => inGroup(row))
    .map((shown, index) => ({ ...shown, index }));
  const wanted = searchKey(query);
  const visible = rows.filter(
    ({ row, zone }) =>
      CLUBS[row.clubId] &&
      searchKey(CLUBS[row.clubId]!.name).includes(wanted) &&
      (filter === "all" || filter === zone || (filter === "mine" && row.clubId === career.clubId)),
  );
  const activeZones = [...new Set(rows.flatMap((r) => r.zone ?? []))];
  const average = (goals: number, games: number) =>
    (games ? goals / games : 0).toLocaleString(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  const long = words.long.split("|");

  return (
    <div className="standings">
      <div className="file-stack file-pair">
        <Field label={words.search}>
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        </Field>
        <Field label={words.show}>
          <NativeSelect value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">{words.all}</option>
            {table.some((r) => r.clubId === career.clubId) ? (
              <option value="mine">{words.mine}</option>
            ) : null}
            {activeZones.map((zone) => (
              <option key={zone} value={zone}>
                {words[zone]}
              </option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <p className="file-note mt-3" role="status">
        {fillMessage(words.count, { x: visible.length, y: rows.length })}
      </p>
      <ul className="standings-legend" aria-label={words.legend}>
        {activeZones.map((zone) => (
          <li key={zone} data-zone={zone}>
            {words[zone]}
          </li>
        ))}
      </ul>
      <DataTable
        label={words.label}
        fit="pin"
        state={
          visible.length
            ? undefined
            : {
                kind: "empty",
                title: words.none,
                action: (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setQuery("");
                      setFilter("all");
                    }}
                  >
                    {words.clear}
                  </Button>
                ),
              }
        }
      >
        <thead>
          <tr>
            <th scope="col">{words.club}</th>
            {words.short.split("|").map((short, i) => (
              <th key={short} scope="col">
                <abbr title={long[i]}>{short}</abbr>
              </th>
            ))}
            <th scope="col">{words.form}</th>
            <th scope="col">{words.target}</th>
          </tr>
        </thead>
        <tbody>
          {visible.map(({ row, index, zone }) => {
            const { clubId, pts, p, w, d, l, gf, ga } = row;
            const club = CLUBS[clubId]!;
            const details = tableDetails(career.fixtures, clubId);
            const moved = previous.length
              ? previous.findIndex((r) => r.clubId === clubId) - index
              : 0;
            const open = expanded === clubId;
            const entry = entries.find((e) => e.clubId === clubId);
            const next = details.next;
            return (
              <Fragment key={clubId}>
                <tr data-mine={clubId === career.clubId || undefined}>
                  <th scope="row">
                    <button
                      type="button"
                      className="standings-club"
                      data-zone={zone ?? undefined}
                      aria-expanded={open}
                      aria-controls={open ? `club-${clubId}` : undefined}
                      onClick={() => setExpanded(open ? null : clubId)}
                    >
                      <span className="standings-place">{index + 1}</span>
                      <Crest club={club} size={24} />
                      <span className="flex-1">
                        {club.name}
                        {moved ? (
                          <small>
                            <span aria-hidden="true">{`${moved > 0 ? "↑" : "↓"} ${Math.abs(moved)}`}</span>
                            <span className="sr-only">
                              {fillMessage(moved > 0 ? words.up : words.down, {
                                n: Math.abs(moved),
                              })}
                            </span>
                          </small>
                        ) : null}
                      </span>
                      <ChevronDown aria-hidden="true" size={16} />
                    </button>
                  </th>
                  <td>
                    <strong>{pts}</strong>
                  </td>
                  {[p, w, d, l, gf - ga > 0 ? `+${gf - ga}` : gf - ga, gf, ga].map((value, i) => (
                    <td key={i}>{value}</td>
                  ))}
                  <td>{p ? Math.round((pts / (p * 3)) * 100) : 0}</td>
                  <td>
                    {details.form.length ? (
                      <FormPips
                        form={details.form.map(({ result }) => result as FormLetter)}
                        label={`${words.form}: ${club.name}`}
                      />
                    ) : (
                      words.noGames
                    )}
                  </td>
                  <td className="standings-target">{target(zone)}</td>
                </tr>
                {open ? (
                  <tr>
                    <td colSpan={12}>
                      <dl id={`club-${clubId}`} className="file-facts standings-detail">
                        {details.form.length ? (
                          <div>
                            <dt>{words.form}</dt>
                            <dd>
                              {details.form.map(({ fixture }) => (
                                <span key={fixture.round} className="block">
                                  {CLUBS[fixture.home]?.name} {fixture.homeGoals}–
                                  {fixture.awayGoals} {CLUBS[fixture.away]?.name}
                                </span>
                              ))}
                            </dd>
                          </div>
                        ) : null}
                        <div>
                          <dt>{words.split}</dt>
                          <dd>
                            {details.homePoints} · {details.awayPoints}
                          </dd>
                        </div>
                        <div>
                          <dt>{words.average}</dt>
                          <dd>
                            {fillMessage(words.averageOf, { a: average(gf, p), b: average(ga, p) })}
                          </dd>
                        </div>
                        <div>
                          <dt>{words.next}</dt>
                          <dd>
                            {next
                              ? fillMessage(
                                  next.home === clubId ? words.nextHome : words.nextAway,
                                  {
                                    club:
                                      CLUBS[next.home === clubId ? next.away : next.home]?.name ??
                                      "—",
                                    n: next.round,
                                  },
                                )
                              : words.over}
                          </dd>
                        </div>
                        <div>
                          <dt>{words.projection}</dt>
                          <dd>
                            {entry ? `${entry.name} · ${target(zone)}` : target(zone)}
                            {entry ? (
                              <small className="file-note block">
                                {placeReason(entry.reason, lang)}
                              </small>
                            ) : null}
                            <small className="file-note block">{words.mayChange}</small>
                          </dd>
                        </div>
                      </dl>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </DataTable>
    </div>
  );
}
