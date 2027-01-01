import { beforeAll, describe, expect, it } from "vitest";

import { initCareer } from "./career";
import { leagueOfClub } from "./club-league";
import { LEAGUES } from "./data/leagues";
import { loadMoreLeagues } from "./data/more-leagues";
import { leagueClubIds } from "./league-clubs";
import { REGIONAL_LINKS } from "./pyramid";
import * as sandbox from "./sandbox";
import type { CareerState } from "./types";

const play = (leagueId: string, clubId: string): CareerState => ({
  ...initCareer(leagueId, clubId, "Ana"),
  sandbox: { v: 1, rival: 0, safe: true },
});
let free: CareerState;
let paulista: CareerState;

beforeAll(async () => {
  await loadMoreLeagues();
  free = play("bra", "fla");
  paulista = play("x5767", "pal");
});

describe("clubs of a state league that change places", () => {
  const stateLeague = (id: string) => Object.hasOwn(REGIONAL_LINKS, id);
  /** How many divisions and how many state leagues list a club. */
  const places = (state: CareerState, club: string) => {
    const ids = LEAGUES.map(({ id }) => id).filter((id) => leagueClubIds(state, id).includes(club));
    return [ids.filter((id) => !stateLeague(id)).length, ids.filter(stateLeague).length];
  };

  it("never puts a club in two divisions, nor in two state leagues", () => {
    const careers = [free, paulista];
    const leagues = LEAGUES.filter((league) => league.country === "Brasil");
    for (const state of careers) {
      const listed = sandbox.clubsByPlace(state);
      let made = 0;
      for (const from of leagues)
        for (const to of leagues) {
          // The clubs at both ends of each list, and the four known from a state league.
          const some = (id: string) => {
            const ids = listed(id);
            return ids.filter((club, i) => i % 7 === 0 || (/^bra\d/.test(id) && /^x/.test(club)));
          };
          for (const a of some(from.id).slice(0, 4))
            for (const b of some(to.id).slice(0, 4)) {
              const next = sandbox.swapClubs(state, a, b);
              if (next === state) continue;
              made++;
              for (const club of [a, b]) {
                const [divisions, states] = places(next, club);
                expect([club, divisions! <= 1, states! <= 1]).toEqual([club, true, true]);
                expect(divisions! + states!).toBeGreaterThan(0);
              }
              for (const league of [from, to])
                expect(leagueClubIds(next, league.id)).toHaveLength(
                  leagueClubIds(state, league.id).length,
                );
            }
        }
      expect(made).toBeGreaterThan(100);
    }
  }, 120_000);

  it("knows the division of clubs that came with their state league", () => {
    // Cuiabá, Operário, Itabaiana and Maringá.
    const known = {
      x5762_136831: "bra2",
      x5766_136829: "bra2",
      x5773_142254: "bra3",
      x5766_147148: "bra3",
    };
    const listed = sandbox.clubsByPlace(free);
    for (const [club, league] of Object.entries(known)) {
      expect(leagueOfClub(free, club)).toBe(league);
      expect(listed(league)).toContain(club);
      expect(listed(club.split("_")[0]!)).not.toContain(club);
      expect(sandbox.takeAnyClub(free, club)).toMatchObject({ clubId: club, leagueId: league });
    }
    const moved = sandbox.swapClubs(free, "x5762_136831", "ath");
    expect(places(moved, "x5762_136831")).toEqual([1, 1]);
    expect(places(moved, "ath")[0]).toBe(1);
    expect(leagueClubIds(moved, "bra2")).toContain("ath");
  });

  it("changes the division and stays in the state championship", () => {
    const club = leagueClubIds(paulista, "bra2")[0]!;
    const next = sandbox.swapClubs(paulista, "pal", club);
    expect(next).not.toBe(paulista);
    expect(next.leagueId).toBe("x5767");
    expect(next.fixtures).toBe(paulista.fixtures);
    expect(places(next, "pal")).toEqual([1, 1]);
    expect(leagueClubIds(next, "bra2")).toContain("pal");
  });
});
