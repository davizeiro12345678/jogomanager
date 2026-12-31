import { beforeAll, describe, expect, it } from "vitest";
import { initCareer } from "../career";
import { buildSquad } from "../squad";
import { BUNDLED_LEAGUES, LEAGUES, getLeague } from "./leagues";
import { loadMoreLeagues, MORE_LEAGUE_IDS } from "./more-leagues";
import { poolForLeague } from "./names";

/** Written by hand from the sources, not from the file under test: league, number of clubs. */
const SIZES = `
x5767:16 x5688:12 x5763:12 x5691:12 x5687:12 x5768:8 x5689:10 x5760:12 x5677:8 x5679:8 x5761:8
x5770:8 x5771:7 y5900:16 y5901:16 y5902:18 y5903:16 y5904:18 w205a:18 w205b:17 y5746:14 y5748:14
y5822:12 y5823:12 y5824:12 y5825:12 y5826:12 y5827:12 y5828:12 y5218:15 y5219:16 y5220:12
y5879:16 y5880:18 y5918a:16 y5918b:17 y5523a:10 y5523b:9 y5523c:9 y5523d:9 y5222:12 y5864:16
y5865:16 y5866:16 y5867:16 y5758:14 y5759:14 y5098:18 y5223a:18 y5223b:18 y5842:10 y5843:11
y5844:11 y5845:11 y5846:11 y5847:12 w582:12 w583:12 w693:11 w694:12 w563:16 y4845:16 w599:16
w600:16 w601:16 y5317:16 y5316:16 w1239:15 w1238:16 w644:16 w646:14 w645:14 w794:14 w795:14
w175:17 w176:13 w177:18 w178:18 y5639:14 y5913:13 y5837:10 y5315a:16 y5315b:16 w418:10 y4907:12
y5907:14 y5385:10 y5527:14 y5656:16 y5652:14 w1075:14 y4812:18 y4961:10 y4973:10 y5839:16
y4911:16 y4912:14 w319:16 y5874:16 w887:20 w289:16 w308:18 w303:15 w306:12 y4744:18 y4900:16
y4659:12 w407:16 y4968:10 y4655:8 w395:11 y4694:16 w758:11 y4826:12 w404:16 w567:16 y4969:16
y4806:10 y5233:16 w813:12
`
  .trim()
  .split(/\s+/)
  .map((entry): [string, number] => {
    const [id = "", size] = entry.split(":");
    return [id, Number(size)];
  });

let before = 0;
beforeAll(async () => {
  before = LEAGUES.length;
  await loadMoreLeagues();
  await loadMoreLeagues();
});

const isState = (id: string) => /^x5[67]\d\d$/.test(id);

describe("the leagues that arrive after the first download", () => {
  it("come once, after the bundled ones, with the clubs of the real season", () => {
    expect(before).toBe(BUNDLED_LEAGUES.length);
    expect(before).toBe(300);
    expect(LEAGUES).toHaveLength(300 + SIZES.length);
    expect(new Set(LEAGUES.map(({ id }) => id)).size).toBe(LEAGUES.length);
    expect(new Set(SIZES.map(([id]) => id))).toEqual(MORE_LEAGUE_IDS);
    for (const [id, size] of SIZES) expect(getLeague(id).clubs, id).toHaveLength(size);
  });

  it("open a career with every club of the league in the calendar", () => {
    for (const league of LEAGUES) {
      const { fixtures } = initCareer(league.id, league.clubs.at(-1)!.id, "Teste");
      const playing = new Set(fixtures.flatMap(({ home, away }) => [home, away]));
      expect(playing, league.id).toEqual(new Set(league.clubs.map(({ id }) => id)));
    }
  }, 240_000);

  it("never put one club in two leagues of a country, except Brazil's state championships", () => {
    const seen = new Map<string, string>();
    for (const league of LEAGUES) {
      if (isState(league.id)) continue;
      for (const club of league.clubs) {
        const key = `${league.country}:${club.sourceTeamId ?? club.id}`;
        expect(seen.get(key), `${club.name} em ${league.id}`).toBeUndefined();
        seen.set(key, league.id);
      }
    }
    for (const league of LEAGUES)
      expect(new Set(league.clubs.map(({ name }) => name)).size, league.id).toBe(
        league.clubs.length,
      );
  });

  it("give each country's athletes names of their own", () => {
    const brazilian = poolForLeague("bra");
    for (const [id] of SIZES) {
      const league = getLeague(id);
      if (league.country === "Brasil") continue;
      const pool = poolForLeague(id);
      expect(pool, id).not.toBe(brazilian);
      const own = (name: string) =>
        pool.first.some((first) => name.startsWith(first)) &&
        pool.last.some((last) => name.endsWith(last));
      for (const { name } of buildSquad(league.clubs[0]!.id))
        expect(own(name), `${id} ${name}`).toBe(true);
    }
  });
});
