import { beforeAll, describe, expect, it } from "vitest";

import { autoSeason } from "./autoplay";
import { initCareer } from "./career";
import { migrateCareer } from "./career-migration";
import { careerMatchContext, careerMatchSelection, quickSimulate } from "./career-quick-sim";
import { buildReadySquad } from "./career-squad";
import { leagueOfClub } from "./club-league";
import { CLUBS, getLeague, LEAGUES } from "./data/leagues";
import { effectivePlayer } from "./player-effective";
import { leagueClubIds } from "./league-clubs";
import { buildTeamSetup } from "./quickMatch";
import * as sandbox from "./sandbox";
import { sandboxRivalSetup } from "./sandbox-rival";
import type { CareerState, SandboxState } from "./types";

const rules: SandboxState = { v: 1, rival: 0, safe: true };
let normal: CareerState;
let free: CareerState;
const AT = 1_800_000_000_000;

beforeAll(() => {
  normal = initCareer("bra", "fla", "Ana");
  free = { ...normal, sandbox: rules };
});

const playerOf = (clubId: string, at = 5) => buildReadySquad(clubId)[at]!;
/** What the match worker asks of a line-up before it accepts the career. */
const canPlay = (state: CareerState) => {
  const eleven = state.lineup.map((id) => state.players[id]);
  return (
    new Set(state.lineup).size === 11 &&
    eleven.every((player) => player?.clubId === state.clubId) &&
    eleven.some((player) => player?.pos === "GK") &&
    state.bench.every((id) => state.players[id] && !state.lineup.includes(id))
  );
};

it("changes nothing in a normal career, whatever is asked", () => {
  const id = normal.lineup[3]!;
  const asked: CareerState[] = [
    sandbox.setMoney(normal, 500),
    sandbox.setFacilities(normal, { capacity: 90_000 }),
    sandbox.setRival(normal, 12),
    sandbox.setSafe(normal, true),
    sandbox.setClubStrength(normal, "pal", 40),
    sandbox.editPlayer(normal, id, { ovr: 99 }),
    sandbox.bringPlayer(normal, playerOf("pal"), "Série A"),
    sandbox.dropPlayer(normal, normal.bench[0]!),
    sandbox.swapClubs(normal, "fla", leagueClubIds(normal, "bra2")[0]!),
    sandbox.cancelSwap(normal, "fla", "pal"),
    sandbox.applyPendingSwaps(normal),
    sandbox.takeAnyClub(normal, "pal"),
  ];
  for (const state of asked) expect(state).toBe(normal);
});

describe("money and buildings", () => {
  it("keeps what is typed inside the limits of a save", () => {
    expect(sandbox.setMoney(free, 750.25).finances.budget).toBe(750.3);
    expect(sandbox.setMoney(free, 1e9).finances.budget).toBe(10_000);
    expect(sandbox.setMoney(free, -5).finances.budget).toBe(0);
    expect(sandbox.setMoney(free, Number.NaN)).toBe(free);
    const built = sandbox.setFacilities(free, {
      capacity: 5,
      stadiumUpgrades: 9,
      staff: { assistente: 5, preparador: -1, medico: Number.NaN, olheiro: 3 },
      operatingPlan: { academy: 3, medical: 0, scouting: 2, commercial: 1 },
    });
    expect(built).toMatchObject({
      capacity: 1_000,
      stadiumUpgrades: 5,
      staff: { assistente: 5, preparador: 0, medico: 1, olheiro: 3 },
      operatingPlan: { academy: 3, medical: 0, scouting: 2, commercial: 1 },
    });
    expect(migrateCareer(built)).toMatchObject({ capacity: 1_000, sandbox: rules });
  });

  it("eases the pressure when the job is at risk again", () => {
    const cornered = { ...free, pressure: 100 };
    expect(sandbox.setSafe(cornered, false)).toMatchObject({
      pressure: 60,
      sandbox: { safe: false },
    });
  });
});

describe("difficulty", () => {
  const wins = (state: CareerState) => {
    const ctx = careerMatchContext(state, "fla", "pal");
    let won = 0;
    for (let seed = 0; seed < 600; seed++) {
      const { hg, ag } = quickSimulate("fla", "pal", `d${seed}`, ctx);
      if (hg > ag) won++;
    }
    return won;
  };

  it("gives the normal match when it is normal", () => {
    expect(careerMatchContext(free, "fla", "pal")).toEqual(
      careerMatchContext(normal, "fla", "pal"),
    );
    expect(careerMatchContext(free, "pal", "cor")).toEqual(
      careerMatchContext(normal, "pal", "cor"),
    );
    const rival = buildTeamSetup("pal");
    expect(sandboxRivalSetup(free, rival)).toBe(rival);
    expect(sandboxRivalSetup(normal, rival)).toBe(rival);
  });

  it("makes each level harder than the one before", () => {
    const levels = ([-12, -6, 0, 6, 12] as const).map((rival) =>
      wins(sandbox.setRival(free, rival)),
    );
    expect(levels).toEqual([...levels].sort((a, b) => b - a));
    expect(new Set(levels).size).toBe(5);
    // Only for the person's matches: the others go on as they are.
    expect(careerMatchContext(sandbox.setRival(free, 12), "pal", "cor")).toEqual(
      careerMatchContext(normal, "pal", "cor"),
    );
  });

  it("uses the chosen strength of a club against anyone, and forgets it when it is undone", () => {
    const weak = sandbox.setClubStrength(free, "pal", 35);
    expect(careerMatchContext(weak, "pal", "cor").homeStrength).toBe(35);
    expect(careerMatchContext(weak, "pal", "cor")).not.toHaveProperty("awayStrength");
    expect(wins(weak)).toBeGreaterThan(wins(free));
    expect(sandbox.setClubStrength(weak, "pal", null).sandbox).toEqual(rules);
    expect(sandbox.setClubStrength(free, "fla", 99)).toBe(free);
  });

  it("changes the opponent of a live match, starters and bench, inside what a match accepts", () => {
    const rival = buildTeamSetup("pal");
    const hard = sandboxRivalSetup(sandbox.setRival(free, 12), rival);
    hard.players.forEach((player, at) => {
      expect(player.ovr).toBe(Math.min(99, rival.players[at]!.ovr + 8));
      expect(player.pace).toBe(Math.min(99, rival.players[at]!.pace + 8));
    });
    expect(hard.bench![0]!.ovr).toBeGreaterThan(rival.bench![0]!.ovr);
    const giant = sandbox.setRival(sandbox.setClubStrength(free, "pal", 99), 12);
    for (const player of sandboxRivalSetup(giant, buildTeamSetup("pal")).players)
      expect(Math.max(player.ovr, player.pace, player.passing)).toBeLessThanOrEqual(99);
    const tiny = sandboxRivalSetup(sandbox.setClubStrength(free, "pal", 35), rival);
    for (const player of [...tiny.players, ...tiny.bench!])
      expect(player.physical).toBeGreaterThanOrEqual(20);
  });
});

describe("the squad", () => {
  it("keeps a changed player after the save is opened again and after a season", () => {
    const id = free.lineup[4]!;
    const before = free.players[id]!;
    const raised = sandbox.editPlayer(free, id, {
      ovr: 95,
      age: 22,
      morale: 100,
      injuryWeeks: 2,
      contractYears: 5,
    });
    const reopened = migrateCareer(JSON.parse(JSON.stringify(raised)) as CareerState);
    expect(reopened.players[id]).toMatchObject({
      ovr: 95,
      age: 22,
      morale: 100,
      injuryWeeks: 2,
      contractYears: 5,
    });
    expect(effectivePlayer(reopened.players[id]!, reopened).ovr).toBe(95);
    expect(reopened.players[id]!.potential).toBeGreaterThanOrEqual(95);
    expect(reopened.players[id]!.passing).toBe(Math.min(99, before.passing + 95 - before.ovr));
    // This year's growth is counted from the new rating.
    expect(raised.developmentSeasonStart!.ratings[id]).toBe(95);
    const { state } = autoSeason(raised, 60, AT);
    expect(state.season).toBe(2);
    expect(effectivePlayer(state.players[id]!, state).ovr).toBeGreaterThanOrEqual(93);
  });

  it("lowers a player too, and writes only what was asked", () => {
    const id = free.lineup[6]!;
    const lowered = sandbox.editPlayer(free, id, { ovr: 5, pace: 88 });
    expect(effectivePlayer(lowered.players[id]!, lowered)).toMatchObject({ ovr: 20, pace: 88 });
    // Nothing of the better player he was stays in his details.
    const details = (state: CareerState) =>
      Object.values(state.players[id]!.detailedAttributes!).reduce((sum, value) => sum + value, 0);
    const star = sandbox.editPlayer(free, id, { ovr: 99 });
    const fallen = sandbox.editPlayer(star, id, { ovr: 50 });
    expect(details(fallen)).toBeLessThan(details(star) - 500);
    const rested = sandbox.editPlayer(free, id, { condition: 12 });
    expect(rested.players[id]).toEqual({ ...free.players[id], condition: 12 });
    expect(sandbox.editPlayer(free, "nobody", { ovr: 90 })).toBe(free);
  });

  it("brings a player for nothing, even to a club without money", () => {
    const broke = sandbox.setMoney(free, 0);
    const player = playerOf("pal");
    const id = sandbox.broughtId(player.id);
    const next = sandbox.bringPlayer(broke, player, "Série A");
    expect(next.players[id]).toMatchObject({ clubId: "fla", name: player.name });
    expect(next.finances).toEqual(broke.finances);
    expect(next.financeLedger).toEqual(broke.financeLedger);
    expect(sandbox.bringPlayer(next, player, "Série A")).toBe(next);
    expect(migrateCareer(next).players[id]).toBeTruthy();
  });

  it("lets go down to sixteen with a goalkeeper, and always leaves a team that can play", () => {
    let state = free;
    const count = () => Object.values(state.players).filter((p) => p.clubId === "fla").length;
    // The starters first: each one has to be replaced.
    for (const id of [...state.lineup, ...state.bench]) state = sandbox.dropPlayer(state, id);
    expect(count()).toBe(16);
    expect(canPlay(state)).toBe(true);
    expect(sandbox.canDrop(state, state.lineup[2]!)).toBe(false);
    expect(state.finances).toEqual(free.finances);
    expect(autoSeason(state, 3, AT).weeks).toHaveLength(3);
  });

  it("keeps the last goalkeeper", () => {
    let state = free;
    const keepers = Object.values(state.players).filter(
      (p) => p.pos === "GK" && p.clubId === "fla",
    );
    for (const keeper of keepers) state = sandbox.dropPlayer(state, keeper.id);
    expect(Object.values(state.players).filter((p) => p.pos === "GK")).toHaveLength(1);
  });
});

describe("clubs that change league", () => {
  const second = () => leagueClubIds(free, "bra2")[0]!;
  const sizes = (state: CareerState) =>
    ["bra", "bra2"].map((league) => {
      const ids = leagueClubIds(state, league);
      expect(new Set(ids).size).toBe(ids.length);
      return ids.length;
    });
  const inCalendar = (state: CareerState) =>
    [...new Set(state.fixtures.flatMap((match) => [match.home, match.away]))].sort();

  it("happens at once before the first round, for the person's club as well", () => {
    const other = sandbox.swapClubs(free, "pal", second());
    expect(leagueOfClub(other, "pal")).toBe("bra2");
    expect(inCalendar(other)).toEqual(leagueClubIds(other, "bra").sort());
    expect(other.sandbox).toEqual(rules);
    const own = sandbox.swapClubs(free, "fla", second());
    expect(own.leagueId).toBe("bra2");
    expect(inCalendar(own)).toContain("fla");
    expect(sizes(own)).toEqual(sizes(free));
    expect(migrateCareer(own)).toMatchObject({ leagueId: "bra2" });
  });

  it("waits for the next season once a match was played, and can be undone", () => {
    const started = autoSeason(free, 1, AT).state;
    const waiting = sandbox.swapClubs(started, "pal", second());
    expect(waiting.sandbox?.swaps).toEqual([["pal", second()]]);
    expect(waiting.leagueClubs).toBe(started.leagueClubs);
    expect(sandbox.applyPendingSwaps(waiting)).toBe(waiting);
    expect(sandbox.swapClubs(waiting, "pal", leagueClubIds(free, "bra2")[1]!)).toBe(waiting);
    expect(sandbox.cancelSwap(waiting, "pal", second()).sandbox).toEqual(rules);
  });

  it("keeps the leagues whole through three seasons", () => {
    let state = sandbox.swapClubs(autoSeason(free, 1, AT).state, "pal", second());
    const before = sizes(state);
    for (let year = 0; year < 3; year++) {
      state = sandbox.applyPendingSwaps(autoSeason(state, 60, AT).state);
      expect(state.season).toBe(year + 2);
      expect(state.sandbox).toEqual(rules);
      expect(sizes(state)).toEqual(before);
      expect(inCalendar(state)).toEqual(leagueClubIds(state).sort());
    }
  }, 60_000);

  it("refuses what would mix competitions", () => {
    const english = getLeague("eng").clubs[0]!.id;
    expect(sandbox.swapRefusal(free, "pal", english)).toBe("country");
    expect(sandbox.swapRefusal(free, "pal", "cor")).toBe("same-league");
    expect(sandbox.swapRefusal(free, "pal", "no-such-club")).toBe("unknown");
    const women = LEAGUES.find(
      (league) => /Femin/.test(league.name) && league.country === "Brasil",
    );
    if (women) expect(sandbox.swapRefusal(free, "pal", women.clubs[0]!.id)).toBe("country");
    expect(sandbox.swapClubs(free, "pal", english)).toBe(free);
    // As in the state leagues, whose clubs also play in a national one.
    const both = {
      ...free,
      leagueClubs: {
        bra: leagueClubIds(free, "bra"),
        bra2: [...leagueClubIds(free, "bra2"), "pal"],
      },
    };
    expect(sandbox.swapRefusal(both, "pal", second())).toBe("same-league");
    expect(sandbox.swapClubs(both, "pal", second())).toBe(both);
  });
});

it("makes the change where the pages play the round and the season", async () => {
  const { advanceRoundAsync, autoSeasonAsync } = await import("./simWorkerClient");
  const club = leagueClubIds(free, "bra2")[0]!;
  const waiting = sandbox.swapClubs(autoSeason(free, 1, AT).state, "pal", club);
  const { weeks, state } = await autoSeasonAsync(waiting, 60);
  expect(state.season).toBe(2);
  expect(state.sandbox).toEqual(rules);
  expect(weeks.at(-1)!.state).toBe(state);

  // The same turn of the year, reached by playing the last round.
  const last = Math.max(...waiting.fixtures.map((match) => match.round));
  const { state: eve } = await autoSeasonAsync(waiting, last - waiting.round);
  expect(eve).toMatchObject({ season: 1, round: last, sandbox: { swaps: [["pal", club]] } });
  const { lineup, bench } = careerMatchSelection(eve);
  const turned = await advanceRoundAsync({ ...eve, lineup, bench }, { hg: 1, ag: 0 });
  expect(turned).toMatchObject({ season: 2, sandbox: rules });
  expect(turned.sandbox).not.toHaveProperty("swaps");
}, 60_000);

it("takes over any club, even after being sacked, and plays on", () => {
  const club = getLeague("eng").clubs[3]!.id;
  const before = sandbox.setClubStrength(autoSeason(free, 5, AT).state, club, 60);
  const hired = sandbox.takeAnyClub({ ...before, sacked: true }, club);
  expect(hired).toMatchObject({ clubId: club, leagueId: "eng", round: 1, sacked: false });
  expect(hired.sandbox).toEqual(rules);
  expect(canPlay(hired)).toBe(true);
  expect(autoSeason(hired, 2, AT).weeks).toHaveLength(2);
  expect(CLUBS[club]).toBeTruthy();
});
