import { beforeEach, describe, expect, it } from "vitest";

import { initCareer } from "@/game/career";
import { endSeason } from "@/game/career-season-end";
import { LEAGUES } from "@/game/data/leagues";
import { signRealPlayer } from "@/game/realMarket";
import { generateMarket, signPlayer } from "@/game/transfers";
import type { CareerState } from "@/game/types";
import {
  careerMoments,
  careerWeek,
  claimMoment,
  goalMoments,
  type Moment,
  type MomentSource,
  noteTold,
} from "./special-moment-rules";

const names = { club: (id: string) => `clube ${id}`, league: (id: string) => `liga ${id}` };
const kinds = (career: MomentSource) => careerMoments(career, names).map(({ kind }) => kind);

const match = (season: number, round: number, gf: number, ga: number) => ({
  season,
  round,
  comp: "Liga",
  opponentId: "vas",
  home: true,
  gf,
  ga,
  players: [],
});
const news = (id: string, season: number, round: number) => ({
  id,
  season,
  round,
  kind: "premio" as const,
  title: "",
  body: "",
});
const career = (change: Partial<MomentSource> = {}): MomentSource => ({
  season: 2,
  round: 8,
  clubId: "fla",
  leagueId: "bra",
  news: [],
  trophies: [],
  players: {},
  matchLog: [],
  ...change,
});

describe("careerMoments", () => {
  it("a win counts in the week after the match, a draw or a defeat never", () => {
    expect(kinds(career({ matchLog: [match(2, 7, 2, 0), match(2, 6, 0, 1)] }))).toEqual(["win"]);
    expect(kinds(career({ matchLog: [match(2, 7, 1, 1)] }))).toEqual([]);
    expect(kinds(career({ matchLog: [match(2, 7, 0, 3)] }))).toEqual([]);
    expect(kinds(career({ matchLog: [match(2, 5, 2, 0)] }))).toEqual([]);
    expect(careerMoments(career({ matchLog: [match(2, 7, 2, 0)] }), names)[0]).toEqual({
      id: "win:2:7:Liga:vas",
      kind: "win",
      week: 2007,
      values: { gf: 2, ga: 0, name: "clube vas" },
    });
  });

  it("a title counts in its season and in the first week of the next one", () => {
    const trophies = [{ season: 1, name: "Série A" }];
    expect(kinds(career({ season: 2, round: 1, trophies }))).toEqual(["title"]);
    expect(kinds(career({ season: 2, round: 2, trophies }))).toEqual([]);
    expect(kinds(career({ season: 1, round: 30, trophies }))).toEqual(["title"]);
  });

  it("the champion of a lower division is told both things in one card", () => {
    const up = career({
      round: 1,
      leagueId: "bra",
      trophies: [{ season: 1, name: "Série B" }],
      news: [news("subiu-1", 1, 38)],
    });
    expect(careerMoments(up, names).find(({ kind }) => kind === "title")?.values).toEqual({
      name: "Série B",
      season: 1,
      league: "liga bra",
    });
  });

  it("a relegation, an old promotion and a player who already left are not moments", () => {
    expect(kinds(career({ round: 1, news: [news("desceu-1", 1, 38)] }))).toEqual([]);
    expect(kinds(career({ round: 9, news: [news("subiu-1", 1, 38)] }))).toEqual([]);
    const financeLedger = [
      {
        id: "signing-fla-2-free-x",
        season: 2,
        round: 8,
        kind: "mercado" as const,
        label: "",
        income: 0,
        expense: 1,
      },
    ];
    expect(kinds(career({ financeLedger }))).toEqual([]);
  });
});

describe("careerMoments on careers the game really writes", () => {
  const start = initCareer("bra", "fla", "Marina Duarte");

  it("does not draw, and does not touch the save", () => {
    const before = JSON.stringify(start);
    expect(careerMoments(start, names)).toEqual(careerMoments(start, names));
    expect(JSON.stringify(start)).toBe(before);
    expect(kinds(start)).toEqual([]);
  });

  it("recognises a signing made in the transfer market", () => {
    const rich: CareerState = { ...start, finances: { ...start.finances, budget: 900 } };
    const entry = generateMarket("momento")[0]!;
    const signed = signPlayer(rich, entry);
    expect(signed).not.toBe(rich);
    expect(careerMoments(signed, names)).toMatchObject([
      { kind: "signing", values: { name: entry.name } },
    ]);
  });

  it("recognises a real player signed in the market of the screen", () => {
    const rich: CareerState = { ...start, finances: { ...start.finances, budget: 900 } };
    const target = {
      id: "11111111-2222-4333-8444-555555555555",
      name: "Rafael Nunes",
      pos: "FW",
      age: 24,
      ovr: 74,
      clubId: "vas",
    } as unknown as Parameters<typeof signRealPlayer>[1];
    const signed = signRealPlayer(rich, target, { fee: 5, wage: 80 });
    expect(signed).not.toBe(rich);
    expect(careerMoments(signed, names)).toMatchObject([
      { kind: "signing", values: { name: "Rafael Nunes" } },
    ]);
  });

  it("recognises the champion of the second division, who also goes up", () => {
    const club = LEAGUES.find(({ id }) => id === "bra2")!.clubs[0]!.id;
    const second = initCareer("bra2", club, "Marina Duarte");
    // The club wins every match it plays, and the home side all the others.
    const fixtures = second.fixtures.map((fixture) => ({
      ...fixture,
      homeGoals: fixture.away === club ? 0 : 1,
      awayGoals: fixture.away === club ? 1 : 0,
    }));
    const ended = endSeason({ ...second, round: 38, fixtures });
    expect(ended.leagueId).toBe("bra");
    const found = careerMoments(ended, names);
    expect(found.map(({ kind }) => kind)).toEqual(["promotion", "title"]);
    expect(found[1]!.values).toMatchObject({ season: second.season, league: "liga bra" });
  });
});

describe("claimMoment", () => {
  let saved: Map<string, string>;
  let storage: Pick<Storage, "getItem" | "setItem">;
  beforeEach(() => {
    saved = new Map();
    storage = {
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => void saved.set(key, value),
    };
  });
  const moment = (kind: Moment["kind"], id = kind as string): Moment => ({ id, kind, values: {} });
  const win = (week: number): Moment => ({ id: `win:${week}`, kind: "win", week, values: {} });
  const claim = (at: number, ...moments: Moment[]) =>
    claimMoment(storage, "career:1", at, moments)?.id ?? null;

  it("the first visit only marks the starting point", () => {
    expect(claim(1005, moment("title"), moment("win"))).toBeNull();
    expect(claim(1005, moment("title"), moment("win"))).toBeNull();
  });

  it("shows what is new once, and never again after a reload", () => {
    claim(1005);
    expect(claim(1006, moment("win", "win:5"))).toBe("win:5");
    expect(claim(1006, moment("win", "win:5"))).toBeNull();
    expect(claim(1007, moment("win", "win:5"))).toBeNull();
  });

  it("does not tell again what a page told by itself, and keeps the title for the next one", () => {
    const told = (at: number, ...moments: Moment[]) => noteTold(storage, "career:1", at, moments);
    claim(1005);
    // One round in the season simulator, won: without the note it would be told twice.
    told(1006, win(1005));
    expect(claim(1006, win(1005))).toBeNull();
    // The next win, played on another page, is news again.
    expect(claim(1007, win(1006))).toBe("win:1006");
    told(1008, win(1007), moment("title"));
    expect(claim(1008, win(1007), moment("title"))).toBe("title");
    expect(claim(1008, win(1007), moment("title"))).toBeNull();
  });

  it("opened first by such a page, the story still starts there", () => {
    noteTold(storage, "career:1", 1005, [win(1004), moment("title")]);
    expect(claim(1005, win(1004), moment("title"))).toBeNull();
    expect(claim(1006, win(1005), moment("title"))).toBe("win:1005");
  });

  it("shows only the rarest when several arrive together, and drops the others", () => {
    claim(1038);
    const all = [moment("win"), moment("signing"), moment("promotion"), moment("title")];
    expect(claim(2001, ...all)).toBe("title");
    expect(claim(2001, ...all)).toBeNull();
  });

  it("tells a win to whoever was here in its week, not after simulated weeks", () => {
    claim(1005);
    expect(claim(1006, win(1005))).toBe("win:1005");
    expect(claim(1012, win(1011))).toBeNull();
    expect(claim(1014, win(1013), moment("title"))).toBe("title");
    // The rest of the season simulated, and its last match won.
    expect(claim(2001, win(1038))).toBeNull();
    // The last match of the season, played.
    expect(claim(2038)).toBeNull();
    expect(claim(3001, win(2038))).toBe("win:2038");
  });

  it("remembers what is still current, however much happens meanwhile", () => {
    claim(1005);
    const title = moment("title", "title:1:Copa");
    expect(claim(1006, title)).toBe("title:1:Copa");
    for (let week = 7; week < 90; week++)
      expect(claim(1000 + week, title, moment("signing", `signing:${week}`))).toBe(
        `signing:${week}`,
      );
    expect(claim(1090, title)).toBeNull();
  });

  describe("the goals of a match", () => {
    /** What the screen hands over each time the clock moves. */
    const watch = (minute: number, goals: number[], finished = false) =>
      claimMoment(
        storage,
        "match:1",
        minute,
        goalMoments({
          goals: goals.map((at) => ({ minute: at })),
          minute,
          finished,
          name: "Flamengo",
        }),
      );

    it("tells a goal once, with the minute it was scored in", () => {
      watch(0, []);
      expect(watch(33, [])).toBeNull();
      expect(watch(34, [34])).toMatchObject({
        kind: "goal",
        values: { name: "Flamengo", minute: 34 },
      });
      expect(watch(34, [34])).toBeNull();
      expect(watch(35, [34])).toBeNull();
      expect(watch(35, [34, 35])?.values["minute"]).toBe(35);
    });

    it("says nothing when the clock jumps from 10 to 90 and the match is over", () => {
      watch(0, []);
      watch(10, []);
      expect(watch(90, [23, 57, 81], true)).toBeNull();
      // Nor for a goal in the very last minute, under the final whistle.
      watch(0, []);
      watch(10, []);
      expect(watch(90, [90], true)).toBeNull();
    });

    it("says nothing about an old goal when the clock jumps and the match goes on", () => {
      watch(0, []);
      watch(10, []);
      expect(watch(45, [23])).toBeNull();
      expect(watch(46, [23])).toBeNull();
      expect(watch(47, [23, 47])?.values["minute"]).toBe(47);
    });

    it("tells the first goal again when the match starts again", () => {
      watch(0, []);
      expect(watch(34, [34])).not.toBeNull();
      watch(2, []);
      expect(watch(34, [34])).not.toBeNull();
    });

    it("keeps the minute of the goal when the clock turns before the screen looks again", () => {
      watch(0, []);
      watch(10, []);
      expect(watch(11, [10])?.values["minute"]).toBe(10);
    });
  });

  it("starts again when the career went back in time", () => {
    claim(1005);
    expect(claim(1006, win(1005))).toBe("win:1005");
    expect(claim(1002, win(1001))).toBeNull();
    expect(claim(1006, win(1005))).toBeNull();
    expect(claim(1007, win(1006))).toBe("win:1006");
  });

  it("does not repeat a title after a visit to an older copy of the career", () => {
    const title = moment("title", "title:3:Copa");
    claim(3019);
    expect(claim(3020, title)).toBe("title:3:Copa");
    // The older copy, once with a title of its own time, and back again.
    expect(claim(2030, moment("title", "title:2:Copa"))).toBeNull();
    expect(claim(2031, moment("title", "title:2:Copa"))).toBeNull();
    expect(claim(3020, title)).toBeNull();
    expect(claim(3021, title)).toBeNull();
    // What happens after that is news as always.
    expect(claim(3022, title, moment("signing"))).toBe("signing");
  });

  it("celebrates again in a new career of the same coach at the same club", () => {
    const title = moment("title", "title:1:Copa");
    claim(1019);
    expect(claim(1020, title)).toBe("title:1:Copa");
    expect(claim(careerWeek({ season: 1, round: 1 }))).toBeNull();
    expect(claim(1020, title)).toBe("title:1:Copa");
  });

  it("keeps the careers apart and forgets the oldest ones", () => {
    claim(1005);
    for (let i = 0; i < 20; i++) claimMoment(storage, `match:${i}`, 1, []);
    const seen = JSON.parse([...saved.values()][0]!);
    expect(Object.keys(seen)).toHaveLength(12);
    expect(claim(1006, moment("win"))).toBeNull();
  });

  it("shows nothing when the browser refuses to remember, or remembered nonsense", () => {
    claim(1005);
    const full = { ...storage, setItem: () => void 0 };
    full.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    expect(claimMoment(full, "career:1", 1006, [moment("win")])).toBeNull();
    for (const nonsense of ["{", "null", "[]", '{"career:1":7}', '{"career:1":{"ids":3}}']) {
      for (const key of saved.keys()) saved.set(key, nonsense);
      expect(claim(1006, moment("win"))).toBeNull();
      expect(claim(1007, moment("win"), moment("title"))).toBe("title");
    }
  });

  it("counts one week for each round and turns with the season", () => {
    expect(careerWeek({ season: 1, round: 38 })).toBeLessThan(careerWeek({ season: 2, round: 1 }));
  });
});
