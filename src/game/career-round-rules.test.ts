import { describe, expect, it } from "vitest";

import en from "@/i18n/saved/en";
import es from "@/i18n/saved/es";
import { savedTextReader } from "@/i18n/saved-text";
import { evaluateAchievements } from "./achievements";
import { agentConversation, agentReact } from "./agent";
import { autoWeek } from "./autoplay";
import { advanceRound, initCareer, runPremiumScouting, runScouting } from "./career";
import { isJobOfferEligible, isTransferOfferEligible, takeJob } from "./career-jobs";
import { migrateCareer } from "./career-migration";
import { endSeason } from "./career-season-end";
import { worldFor } from "./career-world";
import { getLeague, LEAGUES } from "./data/leagues";
import { formatWage } from "./economy";
import { checkSacking } from "./events";
import { applyCoachDecision, coachDecision } from "./coach-decisions";
import { FORMATIONS } from "./formations";
import { askingPrice, negotiate, sellToClub, signRealPlayer, type RealTarget } from "./realMarket";
import { applyRegens } from "./regen";
import { computeTable } from "./season";
import { DRILLS, drillDoneThisRound, runDrill } from "./training-drills";
import { releasePlayer } from "./transfers";
import type { CareerState, Player } from "./types";
import { applyTalk, detectUnhappy, settlePromises } from "./unhappy";

const AT = Date.UTC(2026, 0, 1);
const base = initCareer("bra", "flu", "Regras");
const starters = () => base.lineup.map((id) => base.players[id]!);
const outfielder = () => starters().find((player) => player.pos === "MF")!;
const withPlayer = (state: CareerState, id: string, change: Partial<Player>): CareerState => ({
  ...state,
  players: { ...state.players, [id]: { ...state.players[id]!, ...change } },
});
const played = (state: CareerState, change: Record<string, object> = {}) =>
  state.lineup.map((pid) => ({
    pid,
    goals: 0,
    assists: 0,
    played: true,
    yellow: 0,
    red: false,
    injuryWeeks: 0,
    ...change[pid],
  }));
const loanTarget: RealTarget = {
  id: "emprestado",
  name: "Atleta Emprestado",
  clubId: "fla",
  pos: "MF",
  age: 24,
  ovr: 74,
  number: 88,
  nationality: null,
  photo: null,
};
const lastRound = (state: CareerState) => Math.max(...state.fixtures.map((f) => f.round));
/** The season as it stands after its last round: every match has a score. */
const finished = (state: CareerState): CareerState => ({
  ...state,
  round: lastRound(state) + 1,
  fixtures: state.fixtures.map((f) => ({ ...f, homeGoals: 1, awayGoals: 0 })),
});

describe("cards and injuries follow who played", () => {
  it("books and injures the starters of simulated weeks, never an unused reserve", () => {
    let state = base;
    let starterMarks = 0;
    for (let week = 0; week < 30; week++) {
      const before = state;
      const next = autoWeek(state, AT);
      if (!next) break;
      const onPitch = new Set(next.state.matchLog![0]!.players.map((p) => p.pid));
      for (const player of Object.values(before.players)) {
        const after = next.state.players[player.id];
        if (!after || next.state.season !== before.season) continue;
        const booked =
          after.yellows > player.yellows || (after.suspended && !player.suspended && true);
        const hurt = player.injuryWeeks === 0 && after.injuryWeeks > 0;
        if (!booked && !hurt) continue;
        if (onPitch.has(player.id)) starterMarks++;
        else expect.fail(`${player.name} não jogou e foi punido ou se machucou`);
      }
      state = next.state;
    }
    expect(starterMarks).toBeGreaterThan(5);
  });

  it("does not punish the bench of a match played live", () => {
    let state = base;
    for (let week = 0; week < 15; week++) {
      const next = advanceRound(state, { hg: 1, ag: 1 }, played(state), "Liga", AT);
      for (const id of state.bench) {
        expect(next.players[id]!.yellows).toBe(state.players[id]!.yellows);
        expect(next.players[id]!.injuryWeeks).toBe(0);
      }
      state = { ...next, lineup: base.lineup, bench: base.bench };
    }
  });

  it("serves one match, not two, for a sending-off by two yellows", () => {
    const id = outfielder().id;
    const booked = withPlayer(base, id, { yellows: 1 });
    const off = advanceRound(
      booked,
      { hg: 0, ag: 0 },
      played(booked, { [id]: { yellow: 2, red: true } }),
      "Liga",
      AT,
    );
    expect(off.players[id]).toMatchObject({ suspended: true, yellows: 1 });
    const direct = withPlayer(base, id, { yellows: 2 });
    const straight = advanceRound(
      direct,
      { hg: 0, ag: 0 },
      played(direct, { [id]: { yellow: 1, red: true } }),
      "Liga",
      AT,
    );
    // A third yellow and a red in one match are one ban: the count starts again.
    expect(straight.players[id]).toMatchObject({ suspended: true, yellows: 0 });
  });

  it.each([1, 2, 3])("keeps a live injury of %i round(s) for that many rounds", (weeks) => {
    const id = outfielder().id;
    let state = advanceRound(
      base,
      { hg: 0, ag: 0 },
      played(base, { [id]: { injuryWeeks: weeks } }),
      "Liga",
      AT,
    );
    expect(state.players[id]!.injuryWeeks).toBe(weeks);
    expect(state.news.some((item) => item.title.endsWith("recuperado"))).toBe(false);
    for (let left = weeks - 1; left >= 0; left--) {
      state = advanceRound(state, { hg: 0, ag: 0 }, [], "Liga", AT);
      expect(state.players[id]!.injuryWeeks).toBe(left);
    }
  });
});

describe("a player who leaves", () => {
  const slots = FORMATIONS["4-3-3"];
  it.each([
    ["sold", (state: CareerState, id: string) => sellToClub(state, id, "fla", 5)],
    ["released", (state: CareerState, id: string) => releasePlayer(state, id)],
  ])("keeps everybody else in place when a starter is %s", (_, leave) => {
    for (const [index, id] of base.lineup.entries()) {
      const next = leave(base, id);
      expect(next.players[id]).toBeUndefined();
      expect(next.lineup).toHaveLength(11);
      expect(new Set(next.lineup).size).toBe(11);
      expect(next.lineup.filter((_, at) => at !== index)).toEqual(
        base.lineup.filter((_, at) => at !== index),
      );
      expect(next.players[next.lineup[index]!]!.pos).toBe(slots[index]!.pos);
      expect(next.bench).not.toContain(next.lineup[index]);
      expect(next.bench).not.toContain(id);
    }
  });

  it("takes his promises, complaints and offers with him", () => {
    const id = outfielder().id;
    const state: CareerState = {
      ...base,
      promises: [{ pid: id, starts: 1, target: 3, untilRound: 4 }],
      rejectedOffers: [id],
      brokenPromises: [id],
      offers: [
        {
          id: "o",
          playerId: id,
          clubId: "fla",
          amount: 3,
          wage: 1,
          season: 1,
          round: 1,
          expiresRound: 4,
        },
      ],
    };
    const next = sellToClub(state, id, "fla", 5);
    expect(next).toMatchObject({
      promises: [],
      rejectedOffers: [],
      brokenPromises: [],
      offers: [],
    });
  });

  it("writes money in the news with the decimals the screen shows", () => {
    const id = outfielder().id;
    const sold = sellToClub(base, id, "fla", 19.178264);
    expect(sold.news[0]!.body).toContain("€19.2M");
    const signed = signRealPlayer(
      { ...base, finances: { ...base.finances, budget: 200 } },
      loanTarget,
      { fee: 11.123456, wage: 60, agentFee: 1.744492 },
    );
    expect(signed.news[0]!.body).toMatch(
      /por €11\.1M, comissão de €1\.7M e luvas de €\d\.\d{1,2}M/,
    );
    expect(releasePlayer(base, id).news[0]!.body).toMatch(/€\d+\.\d{1,2}M\./);
  });
});

describe("loans", () => {
  const rich = { ...base, finances: { ...base.finances, budget: 200 } };
  const loaned = signRealPlayer(rich, loanTarget, { fee: 20, wage: 60, loan: true });
  const id = "real-emprestado";

  it("remembers who owns the player and never sells him", () => {
    expect(loaned.players[id]!.loan).toEqual({ clubId: "fla", untilSeason: 1 });
    expect(sellToClub(loaned, id, "pal", 40)).toBe(loaned);
    const offer = {
      id: "o",
      playerId: id,
      clubId: "pal",
      amount: 40,
      wage: 1,
      season: 1,
      round: 1,
      expiresRound: 4,
    };
    expect(isTransferOfferEligible({ ...loaned, offers: [offer] }, offer)).toBe(false);
  });

  it("sends him back at the end of the season and lets the market list him again", () => {
    const next = endSeason(finished(loaned));
    expect(next.players[id]).toBeUndefined();
    expect(next.lineup).not.toContain(id);
    expect(next.bench).not.toContain(id);
    expect(next.transferredIn).not.toContain("emprestado");
    const goodbye = next.news.find((item) => item.title === "Atleta Emprestado volta ao Flamengo")!;
    expect(savedTextReader(en, true)(goodbye.title)).toBe("Atleta Emprestado returns to Flamengo");
    expect(savedTextReader(es)(goodbye.body)).toBe("La cesión terminó con la temporada 1.");
  });

  it("keeps a bought player", () => {
    const bought = signRealPlayer(rich, loanTarget, { fee: 20, wage: 60 });
    expect(bought.players[id]!.loan).toBeUndefined();
    expect(endSeason(finished(bought)).players[id]).toBeDefined();
  });
});

describe("the word given in the dressing room", () => {
  const id = outfielder().id;
  const promised: CareerState = applyTalk(base, id, "prometer", {
    ok: true,
    message: "",
    moraleDelta: 10,
  });
  const week = (state: CareerState, lineup = state.lineup) =>
    advanceRound({ ...state, lineup }, { hg: 1, ag: 0 }, [], "Liga", AT);

  it("is kept after three starts", () => {
    let state = promised;
    for (const starts of [1, 2]) {
      state = week(state, base.lineup);
      expect(state.promises).toEqual([{ pid: id, starts, target: 3, untilRound: 4 }]);
    }
    state = week(state, base.lineup);
    expect(state.promises).toEqual([]);
    expect(state.brokenPromises ?? []).not.toContain(id);
    expect(state.news.some((item) => item.title.startsWith("Promessa cumprida"))).toBe(true);
  });

  it("is broken when he stays out", () => {
    const without = base.lineup.map((pid) =>
      pid === id ? base.bench.find((other) => base.players[other]!.pos === "MF")! : pid,
    );
    let state = promised;
    for (let round = 0; round < 3; round++) state = week(state, without);
    expect(state.promises).toEqual([]);
    expect(state.brokenPromises).toContain(id);
  });

  it("does not count a round he could not play", () => {
    const hurt = withPlayer(promised, id, { injuryWeeks: 1 });
    const without = base.lineup.filter((pid) => pid !== id);
    const next = week(hurt, without);
    expect(next.promises).toEqual([{ pid: id, starts: 0, target: 3, untilRound: 5 }]);
  });

  it("keeps its remaining matches when the season turns", () => {
    const end = finished(base);
    const next = endSeason({
      ...end,
      promises: [{ pid: id, starts: 2, target: 3, untilRound: end.round + 1 }],
    });
    // A veteran may retire and take the promise with him.
    if (next.players[id])
      expect(next.promises).toEqual([{ pid: id, starts: 2, target: 3, untilRound: 2 }]);
  });

  it("closes an old complaint when it is kept or when a talk works", () => {
    const upset: CareerState = { ...base, rejectedOffers: [id], brokenPromises: [id] };
    expect(detectUnhappy(upset).some((item) => item.pid === id)).toBe(true);
    const talked = applyTalk(upset, id, "elogiar", { ok: true, message: "", moraleDelta: 8 });
    expect(detectUnhappy(talked).some((item) => item.pid === id)).toBe(false);
    const refused = applyTalk(upset, id, "elogiar", { ok: false, message: "", moraleDelta: -3 });
    expect(refused.rejectedOffers).toEqual([id]);
    const kept = settlePromises(
      { ...upset, promises: [{ pid: id, starts: 2, target: 3, untilRound: 9 }] },
      [id],
    );
    expect(kept.brokenPromises).toEqual([]);
  });
});

describe("a player who asked for minutes", () => {
  const id = base.bench.find((pid) => base.players[pid]!.pos === "MF")!;
  const upset = withPlayer({ ...base, pressure: 20 }, id, { unhappy: true, morale: 70 });

  it("stops asking once he plays", () => {
    const lineup = base.lineup.map((pid) => (pid === outfielder().id ? id : pid));
    const played = advanceRound({ ...upset, lineup }, { hg: 1, ag: 0 }, [], "Liga", AT);
    expect(played.players[id]!.unhappy).toBe(false);
  });

  it.each([
    ["listen", false],
    ["reassess", true],
  ])("after the meeting option %s keeps asking: %s", (option, asks) => {
    const event = coachDecision(upset)!;
    expect(event.playerId).toBe(id);
    expect(applyCoachDecision(upset, event.id, option).players[id]!.unhappy).toBe(asks);
  });
});

describe("a manager without a club", () => {
  const sacked = checkSacking({ ...base, pressure: 100 });

  it("does not play for the club that sacked him", () => {
    expect(sacked.sacked).toBe(true);
    expect(autoWeek(sacked, AT)).toBeNull();
    expect(advanceRound(sacked, { hg: 3, ag: 0 }, [], "Liga", AT)).toBe(sacked);
  });

  it("always has an invitation he can accept", () => {
    for (const club of ["rem", "cha", "flu"]) {
      for (let season = 1; season <= 40; season++) {
        const state = checkSacking({
          ...base,
          clubId: club,
          season,
          pressure: 100,
          round: 5,
          jobOffers: [],
        });
        expect(state.jobOffers.some((job) => isJobOfferEligible(state, job))).toBe(true);
      }
    }
  });

  it("keeps the invitations that were still open when he was sacked", () => {
    const invitation = (clubId: string, expiresRound: number) => ({
      id: `job-${clubId}`,
      clubId,
      leagueId: "bra",
      season: 1,
      round: 4,
      expiresRound,
      budget: 10,
      objective: 4,
    });
    const state = checkSacking({
      ...base,
      round: 6,
      pressure: 100,
      jobOffers: [invitation("fla", 8), invitation("pal", 5)],
    });
    const clubs = state.jobOffers.map((job) => job.clubId);
    expect(clubs).toContain("fla");
    expect(clubs).not.toContain("pal");
    expect(clubs.length).toBeGreaterThan(1);
  });

  it("gets a new invitation when an old save only holds dead ones", () => {
    const stuck: CareerState = {
      ...sacked,
      season: 2,
      jobOffers: sacked.jobOffers.map((job) => ({ ...job, season: 1 })),
    };
    const loaded = migrateCareer(structuredClone(stuck));
    expect(loaded.jobOffers.some((job) => isJobOfferEligible(loaded, job))).toBe(true);
    expect(migrateCareer(structuredClone(loaded)).jobOffers).toEqual(loaded.jobOffers);
  });
});

describe("the turn of the season", () => {
  it("drops the offers of the season that ended", () => {
    const end = finished(base);
    const next = endSeason({
      ...end,
      offers: [
        {
          id: "o",
          playerId: outfielder().id,
          clubId: "fla",
          amount: 3,
          wage: 1,
          season: 1,
          round: end.round - 1,
          expiresRound: end.round + 2,
        },
      ],
      jobOffers: [
        {
          id: "j",
          clubId: "fla",
          leagueId: "bra",
          season: 1,
          round: end.round - 1,
          expiresRound: end.round + 3,
          budget: 10,
          objective: 4,
        },
      ],
    });
    expect(next.offers).toEqual([]);
    expect(next.jobOffers).toEqual([]);
  });

  it("lets the manager give the first interview of the new season", () => {
    const next = endSeason({ ...finished(base), pressRound: 1 });
    expect(next.round).toBe(1);
    expect(next.pressRound).toBeUndefined();
  });

  it("does not blame the manager for a retirement as if it were a sale", () => {
    const last = finished(base);
    const round = lastRound(base);
    const before: CareerState = {
      ...withPlayer(last, base.lineup[1]!, { age: 44 }),
      round,
      fixtures: last.fixtures.map((f) =>
        f.round === round ? { ...f, homeGoals: null, awayGoals: null } : f,
      ),
    };
    const next = advanceRound(before, { hg: 1, ag: 0 }, [], "Liga", AT);
    expect(next.season).toBe(2);
    expect(next.players[base.lineup[1]!]).toBeUndefined();
    const memories = worldFor(next).memories;
    expect(memories.filter((memory) => memory.kind === "sale")).toEqual([]);
    const match = next.news.find((item) => item.id.startsWith("world-match"))!;
    expect(match).toMatchObject({ season: 1, round });
  });

  it("tells how many matches a retiring player had", () => {
    const veteran = outfielder().id;
    const end = finished(withPlayer(base, veteran, { age: 44, apps: 23 }));
    const news = endSeason(end).news.find((item) => item.title.endsWith("pendura as chuteiras"));
    expect(news?.body).toContain("depois de 23 jogos na temporada");
  });

  it("replaces who left by position and gives every youth a free shirt", () => {
    let players = base.players;
    for (let season = 1; season <= 12; season++) {
      players = Object.fromEntries(
        Object.entries(players).map(([id, player]) => [id, { ...player, age: player.age + 1 }]),
      );
      players = applyRegens(players, "flu", season, 38).players;
      const squad = Object.values(players);
      const count = (pos: string) => squad.filter((player) => player.pos === pos).length;
      expect(squad).toHaveLength(Object.keys(base.players).length);
      expect(count("GK")).toBeGreaterThanOrEqual(2);
      expect(count("GK")).toBeLessThanOrEqual(4);
      expect(count("FW")).toBeGreaterThanOrEqual(5);
      const numbers = squad.map((player) => player.number);
      expect(new Set(numbers).size).toBe(numbers.length);
    }
  });

  it("does not repeat the weekly luck of the season before", () => {
    const week = (season: number) => {
      const next = advanceRound({ ...base, season }, { hg: 1, ag: 0 }, played(base), "Liga", AT);
      return Object.values(next.players).map((player) => [player.condition, player.morale]);
    };
    expect(week(2)).not.toEqual(week(1));
    expect(week(2)).toEqual(week(2));
  });
});

describe("the board", () => {
  it("never asks for a place the last club would reach", () => {
    const league = LEAGUES.find(({ clubs }) => clubs.length <= 10)!;
    const size = league.clubs.length;
    const weakest = [...league.clubs].sort((a, b) => a.strength - b.strength)[0]!;
    const career = initCareer(league.id, weakest.id, "Meta");
    expect(career.objective).toBeLessThan(size);
    // A save made before the limit is judged by it too.
    const last = finished({ ...career, objective: 15 });
    const worst = computeTable(last).at(-1)!.clubId;
    const next = endSeason({ ...last, clubId: worst });
    const clubs = next.leagueClubs?.[next.leagueId] ?? getLeague(next.leagueId).clubs;
    expect(next.objective).toBeLessThan(clubs.length);
    expect(next.news.some((item) => item.body.includes("A diretoria aprova"))).toBe(false);
  });
});

describe("a new club in the middle of the season", () => {
  it("starts with its own week, promises and complaints", () => {
    const id = outfielder().id;
    const drilled = runDrill(base, DRILLS[0]!.id);
    expect(drillDoneThisRound(drilled)).not.toBeNull();
    const job = {
      id: "j",
      clubId: "fla",
      leagueId: "bra",
      season: 1,
      round: 1,
      expiresRound: 9,
      budget: 10,
      objective: 4,
    };
    const next = takeJob(
      {
        ...drilled,
        pressRound: 1,
        jobOffers: [job],
        promises: [{ pid: id, starts: 0, target: 3, untilRound: 4 }],
        rejectedOffers: [id],
        brokenPromises: [id],
      },
      "j",
    );
    expect(next.clubId).toBe("fla");
    expect(drillDoneThisRound(next)).toBeNull();
    expect(next.pressRound).toBeUndefined();
    expect(next).toMatchObject({ promises: [], rejectedOffers: [], brokenPromises: [] });
  });
});

describe("scouts, agents and prices", () => {
  it("keeps the paid reports when the free scouts go out", () => {
    const paid = runPremiumScouting(base, "pago");
    const bought = paid.scoutReports.map((report) => report.id);
    expect(bought).toHaveLength(5);
    const next = runScouting(paid);
    expect(next.scoutReports.map((report) => report.id)).toEqual(expect.arrayContaining(bought));
    const people = next.scoutReports.map((report) => report.playerId);
    expect(new Set(people).size).toBe(people.length);
    // The free names of the round are replaced, not piled up.
    expect(runScouting(next).scoutReports).toHaveLength(next.scoutReports.length);
  });

  it("asks for tenths of a million, never above the club when it is close", () => {
    for (let ask = 0.3; ask < 4; ask += 0.1) {
      for (const ratio of [0.95, 0.85, 0.6]) {
        const reply = agentReact(agentConversation("x"), "X", ratio, ask, `${ask}-${ratio}`);
        if (reply.counter === undefined) continue;
        expect(reply.counter).toBeGreaterThan(0);
        expect(Math.abs(reply.counter - ask)).toBeLessThan(ask * 0.07 + 0.051);
        if (ratio >= 0.8) expect(reply.counter).toBeLessThanOrEqual(Math.ceil(ask * 10) / 10);
      }
    }
  });

  it("accepts the price the club itself named", () => {
    for (let index = 0; index < 400; index++) {
      const target = { ...loanTarget, id: `alvo-${index}`, ovr: 60 + (index % 30) };
      const ask = askingPrice(target, base);
      for (let attempt = 0; attempt < 2; attempt++) {
        const answer = negotiate(base, target, ask * 0.7, attempt);
        if (answer.status !== "counter") continue;
        expect(answer.counter).toBeLessThanOrEqual(Math.ceil(ask * 10) / 10);
        expect(negotiate(base, target, answer.counter!, attempt + 1).status).toBe("accepted");
      }
    }
  });

  it("writes a wage bill of millions as millions", () => {
    expect(formatWage(395, "pt-BR")).toBe("€395k/sem");
    expect(formatWage(6759, "pt-BR")).toBe("€6,76M/sem");
    expect(formatWage(6759, "en")).toBe("€6.76M/week");
  });

  it("does not take a lower division title for a cup", () => {
    const promoted: CareerState = {
      ...base,
      trophies: [{ season: 1, name: getLeague("bra2").name }],
    };
    expect(evaluateAchievements(promoted)).not.toContain("campeao-copa");
    expect(
      evaluateAchievements({ ...base, trophies: [{ season: 1, name: "Copa do Brasil" }] }),
    ).toContain("campeao-copa");
  });
});

describe("an eleven that lost a place", () => {
  it("is completed when the round closes and there are players to do it", () => {
    const short = { ...base, lineup: base.lineup.slice(0, 10) };
    const next = advanceRound(short, { hg: 1, ag: 0 }, [], "Liga", AT);
    expect(next.lineup).toHaveLength(11);
    expect(new Set(next.lineup).size).toBe(11);
    expect(next.bench.filter((id) => next.lineup.includes(id))).toEqual([]);
  });
});
