import { describe, expect, it, vi } from "vitest";
import { MEMBERSHIP_CORRECTIONS } from "../../scripts/catalog-membership-corrections.mjs";
import { autoSeason } from "./autoplay";
import { initCareer } from "./career";
import { isJobOfferEligible, resign, takeJob } from "./career-jobs";
import { keepSeasonClubs } from "./career-migration";
import { leagueOfClub, playsThisSeason } from "./club-league";
import { SERIE_D_IDS } from "./data/serie-d";
import { CLUBS, LEAGUES } from "./data/leagues";
import { freeAgentOffers, generateJobOffers } from "./events";
import { leagueClubIds } from "./league-clubs";
import { validMatchCommand } from "./match-command-validation";
import { makeRng } from "./rng";
import { generateFixtures } from "./season";
import { travellingClubs } from "./travelling-leagues";
import type { CareerState, JobOffer } from "./types";

/** Plays until the season turns, whatever the board thinks. */
function nextSeason(state: CareerState): CareerState {
  let career = state;
  for (let i = 0; i < 40 && career.season === state.season; i++)
    career = autoSeason({ ...career, approval: 90, pressure: 0, sacked: false }, 8, 0).state;
  expect(career.season).toBe(state.season + 1);
  return career;
}

const offer = (state: CareerState, clubId: string): JobOffer => ({
  id: `job-${clubId}`,
  clubId,
  leagueId: leagueOfClub(state, clubId)!,
  season: state.season,
  round: state.round,
  expiresRound: state.round + 4,
  budget: 10,
  objective: 8,
});

describe("clubs that a correction took out of a league", () => {
  it("still exist for the careers that have them", () => {
    const removed = Object.values(MEMBERSHIP_CORRECTIONS).flatMap((league) => league.remove ?? []);
    expect(removed.length).toBeGreaterThan(10);
    expect(removed.filter((id) => !CLUBS[id]?.name)).toEqual([]);
  });

  it("lets their manager finish the season", () => {
    const now = initCareer("cod", "cod_maz", "Teste");
    const clubs = ["cod_148177", ...leagueClubIds(now).slice(1)];
    const old = {
      ...now,
      clubId: "cod_148177",
      leagueClubs: {},
      fixtures: generateFixtures("cod", "antigo", clubs),
      players: Object.fromEntries(
        Object.entries(now.players).map(([id, p]) => [id, { ...p, clubId: "cod_148177" }]),
      ),
    } as CareerState;
    const after = nextSeason(keepSeasonClubs(old));
    expect(leagueClubIds(after)).toContain("cod_148177");
  }, 60_000);
});

describe("what the worker does not ship", () => {
  it("receives the clubs that only the database has", () => {
    const now = initCareer("hkg", leagueClubIds({} as CareerState, "hkg")[0]!, "Teste");
    expect(travellingClubs(now)).toEqual([]);
    CLUBS["hkg_999999"] = { ...CLUBS[now.clubId]!, id: "hkg_999999", name: "Só no banco" };
    const career = {
      ...now,
      leagueClubs: { ...now.leagueClubs, hkg: [...leagueClubIds(now), "hkg_999999"] },
    };
    const clubs = travellingClubs(career);
    delete CLUBS["hkg_999999"];
    expect(clubs.map((club) => club.name)).toEqual(["Só no banco"]);
    const command = { id: 1, type: "autoSeason", career, maxWeeks: 1, evaluatedAt: 0 };
    expect(validMatchCommand({ ...command, clubs, withoutPack: true })).toBe(true);
    expect(validMatchCommand({ ...command, clubs: [{ id: "__proto__" }] })).toBe(false);
  });

  it("accepts the biggest imported competition, with 158 clubs", () => {
    const career = initCareer("bra", "fla", "Teste");
    const league = (n: number) => ({
      id: "af848",
      name: "Copa",
      clubs: Array.from({ length: n }, (_, i) => ({ id: `c${i}`, name: `C ${i}`, strength: 60 })),
    });
    const command = { id: 1, type: "autoSeason", career, maxWeeks: 1, evaluatedAt: 0 };
    expect(validMatchCommand({ ...command, leagues: [league(158)] })).toBe(true);
    expect(validMatchCommand({ ...command, leagues: [league(900)] })).toBe(false);
  });
});

describe("jobs after Série D changed its clubs", () => {
  const second = vi.fn(() => nextSeason(initCareer("bra", "fla", "Teste")));
  let kept: CareerState | undefined;
  const career = () => (kept ??= second());

  it("offers no club that has no matches this season", () => {
    const state = career();
    const out = LEAGUES.filter((league) => (SERIE_D_IDS as readonly string[]).includes(league.id))
      .flatMap((league) => league.clubs)
      .find((club) => !playsThisSeason(state, club.id))!;
    expect(out).toBeDefined();
    expect(isJobOfferEligible(state, offer(state, out.id))).toBe(false);
    for (let i = 0; i < 400; i++) {
      const rnd = makeRng(`oferta-${i}`);
      const all = [
        ...generateJobOffers({ ...state, approval: 90 }, rnd),
        ...freeAgentOffers(state, rnd),
      ];
      expect(all.filter((job) => !playsThisSeason(state, job.clubId))).toEqual([]);
    }
    const { jobOffers } = resign({ ...state, jobOffers: [] });
    expect(jobOffers.every((job) => playsThisSeason(state, job.clubId))).toBe(true);
  }, 60_000);

  it("leaves the state championship of the old club behind", () => {
    const state = { ...career(), regionalLeagueId: "x5684" };
    const clubId = leagueClubIds(state, SERIE_D_IDS[3])[0]!;
    const hired = takeJob({ ...state, jobOffers: [offer(state, clubId)] }, `job-${clubId}`);
    expect(hired.clubId).toBe(clubId);
    expect(hired.regionalLeagueId).toBeUndefined();
    // A save from before the fix kept it, and the club ended in a league it is not in.
    const after = nextSeason({ ...hired, regionalLeagueId: "x5684" });
    expect(leagueClubIds(after)).toContain(clubId);
  }, 90_000);
});

describe("champion of Série C", () => {
  it("is who wins the final, on the screen and in the history", () => {
    let state = initCareer("bra3", leagueClubIds({} as CareerState, "bra3")[2]!, "Teste");
    for (let i = 0; i < 3 && state.leagueId === "bra3"; i++) {
      const before = state.season;
      state = nextSeason(state);
      const champion = state.competitionHistory?.at(-1)?.champions["competition:bra-serie-c"];
      const news = state.news.find((item) => item.id === `season-end-${before}`)!;
      expect(champion).toBeDefined();
      expect(news.body).toContain(CLUBS[champion!]!.name);
    }
  }, 90_000);
});
