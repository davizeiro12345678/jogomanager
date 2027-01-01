import { afterEach, describe, expect, it } from "vitest";

import { advanceRound, initCareer, migrateCareer } from "./career";
import { CLUBS, getLeague, LEAGUES } from "./data/leagues";
import { compositionOutdated, pyramidTiers, pyramidZones } from "./pyramid";
import { leagueClubIds } from "./league-clubs";
import { computeTable, nextFixture } from "./season";
import type { CareerState } from "./types";

type Club = (typeof CLUBS)[string];
const undo: (() => void)[] = [];
afterEach(() => {
  while (undo.length) undo.pop()!();
});

function club(id: string, league: string): Club {
  const made: Club = { ...CLUBS["fla"]!, id, league, name: `Novo ${id}`, short: "NOV" };
  delete made.sourceTeamId;
  return made;
}
/** What a correction of the catalogue does: the list of a league changes under old saves. */
function correct(leagueId: string, remove: string[], add: string[]) {
  const league = getLeague(leagueId);
  const before = [...league.clubs];
  undo.push(() => {
    league.clubs.splice(0, league.clubs.length, ...before);
    for (const id of add) delete CLUBS[id];
  });
  for (const id of add) CLUBS[id] = club(id, leagueId);
  league.clubs.splice(
    0,
    league.clubs.length,
    ...before.filter((c) => !remove.includes(c.id)),
    ...add.map((id) => CLUBS[id]!),
  );
}
/** A save as 78a30ff2 wrote it: revision 1 and no list of clubs. */
function oldSave(leagueId: string, clubId: string, rounds = 1): CareerState {
  const { leagueClubs: _, ...rest } = initCareer(leagueId, clubId, "Save antigo");
  let state: CareerState = { ...rest, catalogRevision: 1, pressure: 0 };
  for (let i = 0; i < rounds; i++)
    state = advanceRound(state, nextFixture(state) ? { hg: 1, ag: 1 } : null, [], "Liga", 0);
  return JSON.parse(JSON.stringify(state));
}
/** Scores everything left and plays to the end of the season. */
function close(state: CareerState): CareerState {
  const last = Math.max(...state.fixtures.map((f) => f.round));
  const ready = {
    ...state,
    pressure: 0,
    approval: 90,
    sacked: false,
    round: last,
    fixtures: state.fixtures.map((f) =>
      f.round < last && f.homeGoals === null ? { ...f, homeGoals: 1, awayGoals: 0 } : f,
    ),
  };
  let next = advanceRound(ready, nextFixture(ready) ? { hg: 1, ag: 1 } : null, [], "Liga", 0);
  // The groups of Série D are followed by a knock-out while the club is alive.
  while (next.season === ready.season)
    next = advanceRound(
      { ...next, pressure: 0, approval: 90 },
      nextFixture(next) ? { hg: 1, ag: 1 } : null,
      [],
      "Liga",
      0,
    );
  return next;
}

describe("a career saved before the catalogue was corrected", () => {
  it("keeps its own club and its sixteen rivals in the table (cmr_ton)", () => {
    // The league as it was: the eight that left are back and the six that came are out.
    const corrected = [...getLeague("cmr").clubs];
    const gone = ["uds", "ton", "fau", "bam", "for", "avi", "ast", "rac"].map((id) => `cmr_${id}`);
    const stayed = ["col", "dyn", "coton", "can", "pwd", "vic", "str", "apejes"].map(
      (id) => `cmr_${id}`,
    );
    const { clubs } = getLeague("cmr");
    clubs.splice(0, clubs.length, ...[...stayed, ...gone].map((id) => CLUBS[id]!));
    const old = oldSave("cmr", "cmr_ton");
    clubs.splice(0, clubs.length, ...corrected);
    expect(getLeague("cmr").clubs).toHaveLength(14);

    const opened = migrateCareer(old);
    const table = computeTable(opened);
    expect(table).toHaveLength(16);
    expect(table.map((row) => row.clubId)).toContain("cmr_ton");
    expect(opened.fixtures).toEqual(old.fixtures);
    expect(opened.catalogCalendarPending).toBe(true);
    expect(migrateCareer(JSON.parse(JSON.stringify(opened))).leagueClubs).toEqual(
      opened.leagueClubs,
    );

    const next = close(opened);
    expect(next.season).toBe(2);
    const nextClubs = leagueClubIds(next);
    expect(nextClubs).toHaveLength(14);
    expect(nextClubs).toContain("cmr_ton");
    expect(new Set(next.fixtures.flatMap((f) => [f.home, f.away]))).toEqual(new Set(nextClubs));
    expect(next.news.filter((n) => n.id.startsWith("integrity-"))).toEqual([]);
  });

  it("does not show clubs that joined a league after the season began (kwt)", () => {
    const old = oldSave("kwt", getLeague("kwt").clubs[0]!.id);
    const size = getLeague("kwt").clubs.length;
    correct("kwt", [], ["kwt_novo1", "kwt_novo2"]);
    const opened = migrateCareer(old);
    expect(computeTable(opened)).toHaveLength(size);
    expect(leagueClubIds(close(opened))).toHaveLength(size + 2);
  });

  it("also protects a career opened, or started, before the correction arrived", () => {
    const fresh = initCareer("kwt", getLeague("kwt").clubs[0]!.id, "Nova");
    const opened = migrateCareer(oldSave("kwt", getLeague("kwt").clubs[0]!.id));
    const size = getLeague("kwt").clubs.length;
    correct("kwt", [], ["kwt_novo1", "kwt_novo2"]);
    for (const state of [fresh, opened]) {
      expect(computeTable(state)).toHaveLength(size);
      expect(leagueClubIds(close(state))).toHaveLength(size + 2);
    }
  });

  it("covers the league of a job taken in the middle of a career", () => {
    const state = oldSave("kwt", getLeague("kwt").clubs[0]!.id);
    const moved = { ...state, catalogRevision: 2, leagueClubs: { bra: ["fla"] } };
    correct("kwt", [], ["kwt_novo1", "kwt_novo2"]);
    expect(computeTable(migrateCareer(moved))).toHaveLength(getLeague("kwt").clubs.length - 2);
  });

  it.each([
    ["y5079a", "Série D"],
    ["x4665", "Romênia"],
    ["bra3", "Série C"],
  ])("finishes the season and turns the year untouched: %s (%s)", (leagueId) => {
    const old = oldSave(leagueId, getLeague(leagueId).clubs[1]!.id, 2);
    const opened = migrateCareer(old);
    expect(opened.catalogCalendarPending).toBeFalsy();
    expect(computeTable(opened)).toEqual(computeTable(old));
    const next = close(opened);
    expect(next.season).toBe(2);
    expect(compositionOutdated(next.leagueClubs, next.leagueId, 2027)).toBe(false);
    expect(leagueClubIds(next)).toContain(next.clubId);
  });
});

describe("a league that arrives after the pyramid was first asked about", () => {
  it("is linked from then on, and not before", () => {
    const at = LEAGUES.findIndex((league) => league.id === "ned2");
    const [late] = LEAGUES.splice(at, 1);
    undo.push(() => {
      if (!LEAGUES.includes(late!)) LEAGUES.splice(at, 0, late!);
    });
    expect(pyramidTiers("ned")).toEqual([["ned"]]);
    expect(pyramidTiers("ned2")).toBeUndefined();
    expect(pyramidZones("ned", 18)).not.toContain("rebaixamento");
    LEAGUES.push(late!);
    undo.push(() => LEAGUES.pop());
    expect(pyramidTiers("ned2")?.slice(0, 2)).toEqual([["ned"], ["ned2"]]);
    expect(pyramidZones("ned", 18)).toContain("rebaixamento");
  });
});
