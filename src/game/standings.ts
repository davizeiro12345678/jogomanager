import { serieCGroups, singleRound } from "./brazil-states";
import { countryRegulation, type TieCriterion } from "./competition-regulations";
import type { Fixture, TableRow } from "./types";
import { competitionScore } from "./competition-match";
import { getLeague } from "./data/leagues";

/** Desempata grupos empatados; confronto direto usa uma minitabela, nunca comparações cíclicas. */
export function rankTable(rows: TableRow[], fixtures: Fixture[], country: string): TableRow[] {
  const criteria = countryRegulation(country).tieBreakers;
  const split = (group: TableRow[], remaining: TieCriterion[]): TableRow[] => {
    if (group.length < 2) return group;
    const criterion = remaining[0];
    if (!criterion) return [...group].sort((a, b) => a.clubId.localeCompare(b.clubId));
    let head: Map<string, number> | undefined;
    if (criterion === "headToHead") {
      // A CBF só aplica confronto direto quando restam duas associações empatadas.
      if (country === "Brasil" && group.length !== 2) return split(group, remaining.slice(1));
      const ids = new Set(group.map((r) => r.clubId));
      head = new Map(group.map((r) => [r.clubId, 0]));
      const meetings = fixtures.filter((f) => ids.has(f.home) && ids.has(f.away) && !f.stage);
      if (!meetings.length || meetings.some((f) => f.homeGoals === null || f.awayGoals === null))
        return split(group, remaining.slice(1));
      for (const f of meetings) {
        head.set(
          f.home,
          head.get(f.home)! +
            (f.homeGoals! > f.awayGoals! ? 3 : f.homeGoals === f.awayGoals ? 1 : 0),
        );
        head.set(
          f.away,
          head.get(f.away)! +
            (f.awayGoals! > f.homeGoals! ? 3 : f.homeGoals === f.awayGoals ? 1 : 0),
        );
      }
    }
    const value = (r: TableRow): number =>
      criterion === "wins"
        ? r.w
        : criterion === "goalDifference"
          ? r.gf - r.ga
          : criterion === "goalsFor"
            ? r.gf
            : criterion === "headToHead"
              ? head!.get(r.clubId)!
              : -fixtures.reduce(
                  (cards, f) =>
                    f.stage
                      ? cards
                      : cards +
                        (f.events?.filter((e) => e.kind === "vermelho" && f[e.side] === r.clubId)
                          .length ?? 0),
                  0,
                );
    const buckets = new Map<number, TableRow[]>();
    for (const row of group) {
      const key = value(row);
      const bucket = buckets.get(key);
      if (bucket) bucket.push(row);
      else buckets.set(key, [row]);
    }
    return [...buckets]
      .sort(([a], [b]) => b - a)
      .flatMap(([, bucket]) => split(bucket, remaining.slice(1)));
  };
  const points = new Map<number, TableRow[]>();
  for (const row of rows) {
    const bucket = points.get(row.pts);
    if (bucket) bucket.push(row);
    else points.set(row.pts, [row]);
  }
  return [...points].sort(([a], [b]) => b - a).flatMap(([, group]) => split(group, criteria));
}

export function tableFromFixtures(
  clubIds: string[],
  fixtures: Fixture[],
  country: string,
): TableRow[] {
  const rows = new Map(
    clubIds.map((clubId) => [clubId, { clubId, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }]),
  );
  for (const f of fixtures) {
    // The knock-out after the league shares the calendar, not the table.
    if (f.homeGoals === null || f.awayGoals === null || f.stage) continue;
    const h = rows.get(f.home),
      a = rows.get(f.away);
    if (!h || !a) continue;
    h.p++;
    a.p++;
    h.gf += f.homeGoals;
    h.ga += f.awayGoals;
    a.gf += f.awayGoals;
    a.ga += f.homeGoals;
    if (f.homeGoals > f.awayGoals) {
      h.w++;
      h.pts += 3;
      a.l++;
    } else if (f.homeGoals < f.awayGoals) {
      a.w++;
      a.pts += 3;
      h.l++;
    } else {
      h.d++;
      a.d++;
      h.pts++;
      a.pts++;
    }
  }
  return rankTable([...rows.values()], fixtures, country);
}

/** The groups inside one league, unless its season began as a single table. */
export function tableGroups(
  leagueId: string,
  clubIds: string[],
  fixtures: Fixture[],
): string[][] | null {
  const groups = serieCGroups(leagueId, clubIds);
  const group = new Map(groups?.flatMap((clubs, i) => clubs.map((id) => [id, i] as const)));
  return fixtures.some((f) => !f.stage && group.get(f.home) !== group.get(f.away)) ? null : groups;
}

/**
 * The table of a league. Two groups in one league come out interleaved, both leaders first,
 * so the first eight are four of each group and the last six are three of each.
 */
export function leagueTable(
  leagueId: string,
  clubIds: string[],
  fixtures: Fixture[],
  country = getLeague(leagueId).country,
): TableRow[] {
  const groups = tableGroups(leagueId, clubIds, fixtures);
  if (!groups) return tableFromFixtures(clubIds, fixtures, country);
  const tables = groups.map((clubs) => tableFromFixtures(clubs, fixtures, country));
  return tables[0]!.flatMap((_, i) =>
    rankTable(
      tables.map((table) => table[i]!),
      [],
      country,
    ),
  );
}

export function tableDetails(fixtures: Fixture[], clubId: string) {
  const played = fixtures
    .filter(
      (f) =>
        (f.home === clubId || f.away === clubId) && f.homeGoals !== null && f.awayGoals !== null,
    )
    .sort((a, b) => a.round - b.round);
  const points = (f: Fixture) => {
    const gf = f.home === clubId ? f.homeGoals! : f.awayGoals!,
      ga = f.home === clubId ? f.awayGoals! : f.homeGoals!;
    return gf > ga ? 3 : gf === ga ? 1 : 0;
  };
  const home = played.filter((f) => f.home === clubId && !f.stage),
    away = played.filter((f) => f.away === clubId && !f.stage);
  return {
    form: played
      .slice(-5)
      .map((f) => ({ result: points(f) === 3 ? "V" : points(f) === 1 ? "E" : "D", fixture: f })),
    homePoints: home.reduce((sum, f) => sum + points(f), 0),
    awayPoints: away.reduce((sum, f) => sum + points(f), 0),
    next: fixtures
      .filter((f) => (f.home === clubId || f.away === clubId) && f.homeGoals === null)
      .sort((a, b) => a.round - b.round)[0],
  };
}

export function simulateDivisionTable(
  clubIds: string[],
  country: string,
  seed: string,
  leagueId = "",
): TableRow[] {
  const groups = serieCGroups(leagueId, clubIds);
  const single = singleRound(leagueId, clubIds.length);
  const fixtures: Fixture[] = [];
  for (let i = 0; i < clubIds.length; i++)
    for (let j = i + 1; j < clubIds.length; j++) {
      const legs = [
        [clubIds[i]!, clubIds[j]!],
        [clubIds[j]!, clubIds[i]!],
      ] as const;
      if (groups && groups[0]!.includes(legs[0][0]) !== groups[0]!.includes(legs[0][1])) continue;
      for (const [home, away] of single ? [legs[(i + j) % 2]!] : legs) {
        const { hg, ag } = competitionScore(home, away, `${seed}-${home}-${away}`);
        fixtures.push({ round: fixtures.length + 1, home, away, homeGoals: hg, awayGoals: ag });
      }
    }
  return leagueTable(leagueId, clubIds, fixtures, country);
}
